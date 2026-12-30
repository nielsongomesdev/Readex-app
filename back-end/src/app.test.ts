import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";
import { prisma } from "./lib/prisma.js";

interface TestUser {
  email: string;
  password: string;
  name: string;
  token: string;
  id: string;
}

const PASSWORD = `Qa-${crypto.randomBytes(9).toString("hex")}`;
const BOOK_ID = `qa-book-${crypto.randomBytes(6).toString("hex")}`;
const COVER_URL = "https://covers.openlibrary.org/b/id/1-M.jpg";
const CATALOG_PAGE_COUNT = 300;

const catalogBookId = vi.hoisted(() => ({ value: "" }));
vi.mock("./services/catalog.service.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("./services/catalog.service.js")>();
  return {
    ...original,
    getCatalogVolume: async (id: string) => {
      if (id !== catalogBookId.value) return original.getCatalogVolume(id);
      return {
        id,
        source: "google" as const,
        volumeInfo: {
          title: "Livro de QA",
          authors: ["Autora Teste"],
          pageCount: 300,
          publisher: "Editora QA",
          imageLinks: { thumbnail: "https://covers.openlibrary.org/b/id/1-M.jpg" },
        },
      };
    },
  };
});

let app: FastifyInstance;
let alice: TestUser;
let bruno: TestUser;

async function registerAndLogin(label: string): Promise<TestUser> {
  const email = `qa-${label}-${crypto.randomBytes(5).toString("hex")}@readex.test`;
  const name = `QA ${label}`;
  const created = await app.inject({ method: "POST", url: "/users", payload: { name, email, password: PASSWORD } });
  expect(created.statusCode).toBe(201);

  const login = await app.inject({ method: "POST", url: "/login", payload: { email, password: PASSWORD } });
  expect(login.statusCode).toBe(200);
  const body = login.json<{ token: string; user: { id: string } }>();
  return { email, password: PASSWORD, name, token: body.token, id: body.user.id };
}

const auth = (user: TestUser) => ({ authorization: `Bearer ${user.token}` });

beforeAll(async () => {
  catalogBookId.value = BOOK_ID;
  app = await buildApp({ logger: false, rateLimitMax: 10000 });
  await app.ready();
  alice = await registerAndLogin("alice");
  bruno = await registerAndLogin("bruno");
});

afterAll(async () => {
  for (const user of [alice, bruno]) {
    if (user?.token) await app.inject({ method: "DELETE", url: "/users/me", headers: auth(user) });
  }
  await prisma.book.deleteMany({ where: { id: BOOK_ID } });
  await app.close();
  await prisma.$disconnect();
});

describe("saúde e cabeçalhos", () => {
  it("responde ao healthcheck com cabeçalhos de segurança", async () => {
    const res = await app.inject({ method: "GET", url: "/healthcheck" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
  });
});

describe("autenticação", () => {
  it("bloqueia rotas protegidas sem token", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me" });
    expect(res.statusCode).toBe(401);
  });

  it("rejeita senha errada sem revelar qual campo falhou", async () => {
    const res = await app.inject({ method: "POST", url: "/login", payload: { email: alice.email, password: "senha-errada-123" } });
    expect(res.statusCode).toBe(401);
    expect(res.json<{ error: string }>().error).toBe("E-mail ou senha incorretos.");
  });

  it("devolve o perfil do usuário autenticado sem a senha e com no-store", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me", headers: auth(alice) });
    expect(res.statusCode).toBe(200);
    const body = res.json<Record<string, unknown>>();
    expect(body.email).toBe(alice.email);
    expect(body).not.toHaveProperty("password");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("não aceita cadastro com e-mail já usado", async () => {
    const res = await app.inject({ method: "POST", url: "/users", payload: { name: "Outra", email: alice.email, password: PASSWORD } });
    expect(res.statusCode).toBe(409);
  });
});

describe("perfil", () => {
  it("normaliza o handle, salva a bio e recusa handle repetido", async () => {
    const handle = `qa_${crypto.randomBytes(3).toString("hex")}`;
    const updated = await app.inject({
      method: "PATCH",
      url: "/users/me",
      headers: auth(alice),
      payload: { handle: `@${handle.toUpperCase()}`, bio: "  Leitora de testes  ", monthlyGoal: 6, favoriteGenres: ["Fantasia"] },
    });
    expect(updated.statusCode).toBe(200);
    const body = updated.json<{ handle: string; bio: string; monthlyGoal: number; favoriteGenres: string[] }>();
    expect(body.handle).toBe(handle);
    expect(body.bio).toBe("Leitora de testes");
    expect(body.monthlyGoal).toBe(6);
    expect(body.favoriteGenres).toEqual(["Fantasia"]);

    const conflict = await app.inject({ method: "PATCH", url: "/users/me", headers: auth(bruno), payload: { handle } });
    expect(conflict.statusCode).toBe(409);
  });

  it("recusa avatar apontando para um site externo", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/users/me",
      headers: auth(alice),
      payload: { avatarUrl: "https://example.com/rastreador.gif" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("exige a senha atual para trocar a senha", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/users/me/password",
      headers: auth(alice),
      payload: { currentPassword: "nao-e-a-senha", newPassword: `${PASSWORD}-nova` },
    });
    expect(res.statusCode).toBe(400);
  });

  it("trocar a senha encerra as sessões antigas e devolve um token novo", async () => {
    const user = await registerAndLogin("dora");
    const newPassword = `${PASSWORD}-nova`;

    const changed = await app.inject({
      method: "PATCH",
      url: "/users/me/password",
      headers: auth(user),
      payload: { currentPassword: PASSWORD, newPassword },
    });
    expect(changed.statusCode).toBe(200);
    const freshToken = changed.json<{ token: string }>().token;

    const withOldToken = await app.inject({ method: "GET", url: "/users/me", headers: auth(user) });
    expect(withOldToken.statusCode).toBe(401);

    const withNewToken = await app.inject({ method: "GET", url: "/users/me", headers: { authorization: `Bearer ${freshToken}` } });
    expect(withNewToken.statusCode).toBe(200);

    await app.inject({ method: "DELETE", url: "/users/me", headers: { authorization: `Bearer ${freshToken}` } });
  });
});

describe("livros e estante", () => {
  it("registra o livro com os dados do catálogo, ignorando o que o navegador mandou", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/books",
      headers: auth(alice),
      payload: { id: BOOK_ID, title: "Título forjado", author: "Autor forjado", description: "Sinopse forjada" },
    });
    expect(created.statusCode).toBe(201);
    const book = created.json<{ title: string; author: string; description: string | null; coverUrl: string; pageCount: number }>();
    expect(book.title).toBe("Livro de QA");
    expect(book.author).toBe("Autora Teste");
    expect(book.description).toBeNull();
    expect(book.coverUrl).toBe(COVER_URL);
    expect(book.pageCount).toBe(CATALOG_PAGE_COUNT);

    const again = await app.inject({
      method: "POST",
      url: "/books",
      headers: auth(bruno),
      payload: { id: BOOK_ID, title: "Outro título", author: "Outro", description: "Sinopse injetada depois" },
    });
    expect(again.statusCode).toBe(200);
    expect(again.json<{ title: string; description: string | null }>()).toMatchObject({ title: "Livro de QA", description: null });
  });

  it("recusa capa de host desconhecido", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/books",
      headers: auth(alice),
      payload: { title: "Capa estranha", author: "Alguém", coverUrl: "https://example.com/capa.jpg" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("limita as páginas lidas ao total do livro e zera em Quero Ler", async () => {
    const reading = await app.inject({
      method: "POST",
      url: "/shelf",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, status: "Lendo", pagesRead: 9999 },
    });
    expect(reading.statusCode).toBe(201);
    expect(reading.json<{ pagesRead: number }>().pagesRead).toBe(300);

    const wishlist = await app.inject({
      method: "POST",
      url: "/shelf",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, status: "Quero Ler", pagesRead: 50 },
    });
    expect(wishlist.json<{ pagesRead: number }>().pagesRead).toBe(0);

    const finished = await app.inject({
      method: "POST",
      url: "/shelf",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, status: "Lido", pagesRead: 10 },
    });
    expect(finished.json<{ pagesRead: number }>().pagesRead).toBe(300);
  });

  it("lista a estante só do próprio usuário com os campos do livro", async () => {
    const mine = await app.inject({ method: "GET", url: "/shelf", headers: auth(alice) });
    expect(mine.statusCode).toBe(200);
    const items = mine.json<{ bookId: string; book: Record<string, unknown> }[]>();
    expect(items.some((item) => item.bookId === BOOK_ID)).toBe(true);
    expect(items[0]?.book).toHaveProperty("pageCount");
    expect(items[0]?.book).not.toHaveProperty("description");

    const others = await app.inject({ method: "GET", url: "/shelf", headers: auth(bruno) });
    expect(others.json<unknown[]>()).toHaveLength(0);
  });

  it("calcula as estatísticas de leitura", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me/stats", headers: auth(alice) });
    expect(res.statusCode).toBe(200);
    const stats = res.json<{ booksRead: number; pagesRead: number; readByMonth: unknown[] }>();
    expect(stats.booksRead).toBe(1);
    expect(stats.pagesRead).toBe(300);
    expect(stats.readByMonth).toHaveLength(6);
  });

  it("marcar de novo um livro já lido não muda a data de conclusão nem a meta do mês", async () => {
    const finishedLongAgo = new Date("2025-03-10T15:00:00Z");
    await prisma.userBook.update({
      where: { userId_bookId: { userId: alice.id, bookId: BOOK_ID } },
      data: { finishedAt: finishedLongAgo },
    });

    const again = await app.inject({
      method: "POST",
      url: "/shelf",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, status: "Lido", pagesRead: 300 },
    });
    expect(again.json<{ finishedAt: string }>().finishedAt).toBe(finishedLongAgo.toISOString());

    const stats = await app.inject({ method: "GET", url: "/users/me/stats", headers: auth(alice) });
    expect(stats.json<{ booksRead: number; readThisMonth: number }>()).toMatchObject({ booksRead: 1, readThisMonth: 0 });
  });

  it("voltar para Lendo apaga a data de conclusão e concluir de novo grava a data atual", async () => {
    const save = (status: string) =>
      app.inject({ method: "POST", url: "/shelf", headers: auth(alice), payload: { bookId: BOOK_ID, status, pagesRead: 300 } });

    expect((await save("Lendo")).json<{ finishedAt: string | null }>().finishedAt).toBeNull();

    const finishedAt = (await save("Lido")).json<{ finishedAt: string }>().finishedAt;
    expect(Date.now() - new Date(finishedAt).getTime()).toBeLessThan(60_000);
  });
});

describe("resenhas, curtidas e seguidores", () => {
  let reviewId = "";

  it("publica uma resenha e atualiza em vez de duplicar", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/reviews",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, rating: 4, comment: "Boa leitura" },
    });
    expect(created.statusCode).toBe(201);
    reviewId = created.json<{ id: string }>().id;

    const updated = await app.inject({
      method: "POST",
      url: "/reviews",
      headers: auth(alice),
      payload: { bookId: BOOK_ID, rating: 5, comment: "Melhorou na releitura" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json<{ id: string; rating: number }>()).toMatchObject({ id: reviewId, rating: 5 });
  });

  it("filtra resenhas por livro e exige login", async () => {
    const anonymous = await app.inject({ method: "GET", url: `/reviews?bookId=${BOOK_ID}` });
    expect(anonymous.statusCode).toBe(401);

    const res = await app.inject({ method: "GET", url: `/reviews?bookId=${BOOK_ID}`, headers: auth(bruno) });
    expect(res.statusCode).toBe(200);
    const reviews = res.json<{ id: string; user: { id: string } }[]>();
    expect(reviews).toHaveLength(1);
    expect(reviews[0]?.user.id).toBe(alice.id);
  });

  it("listas levam só a referência do avatar, e a imagem sai por uma rota própria", async () => {
    const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
    const inlineAvatar = `data:image/png;base64,${pixel}`;
    const saved = await app.inject({ method: "PATCH", url: "/users/me", headers: auth(alice), payload: { avatarUrl: inlineAvatar } });
    expect(saved.json<{ avatarUrl: string }>().avatarUrl).toBe(inlineAvatar);

    const reviews = await app.inject({ method: "GET", url: `/reviews?bookId=${BOOK_ID}`, headers: auth(bruno) });
    const reference = reviews.json<{ user: { avatarUrl: string } }[]>()[0]?.user.avatarUrl ?? "";
    expect(reference).toMatch(new RegExp(`^/users/${alice.id}/avatar\\?v=[a-z0-9]+$`));
    expect(reviews.body).not.toContain(pixel);

    const users = await app.inject({ method: "GET", url: "/users", headers: auth(bruno) });
    expect(users.body).not.toContain(pixel);
    expect(users.json<Record<string, unknown>[]>()[0]).not.toHaveProperty("updatedAt");

    const image = await app.inject({ method: "GET", url: reference });
    expect(image.statusCode).toBe(200);
    expect(image.headers["content-type"]).toBe("image/png");
    expect(image.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(image.headers["x-content-type-options"]).toBe("nosniff");
    expect(image.rawPayload.equals(Buffer.from(pixel, "base64"))).toBe(true);

    const missing = await app.inject({ method: "GET", url: `/users/${bruno.id}/avatar` });
    expect(missing.statusCode).toBe(404);
  });

  it("só o dono edita ou apaga a resenha", async () => {
    const forbidden = await app.inject({
      method: "PUT",
      url: `/reviews/${reviewId}`,
      headers: auth(bruno),
      payload: { rating: 1, comment: "invasão" },
    });
    expect(forbidden.statusCode).toBe(403);

    const forbiddenDelete = await app.inject({ method: "DELETE", url: `/reviews/${reviewId}`, headers: auth(bruno) });
    expect(forbiddenDelete.statusCode).toBe(403);
  });

  it("curte, descurte e aparece no feed de quem segue", async () => {
    const liked = await app.inject({ method: "POST", url: `/reviews/${reviewId}/like`, headers: auth(bruno) });
    expect(liked.json<{ liked: boolean }>().liked).toBe(true);
    const unliked = await app.inject({ method: "POST", url: `/reviews/${reviewId}/like`, headers: auth(bruno) });
    expect(unliked.json<{ liked: boolean }>().liked).toBe(false);

    const before = await app.inject({ method: "GET", url: "/reviews?following=1", headers: auth(bruno) });
    expect(before.json<unknown[]>()).toHaveLength(0);

    const follow = await app.inject({ method: "POST", url: `/users/${alice.id}/follow`, headers: auth(bruno) });
    expect(follow.statusCode).toBe(201);

    const after = await app.inject({ method: "GET", url: "/reviews?following=1", headers: auth(bruno) });
    expect(after.json<{ id: string }[]>().map((item) => item.id)).toContain(reviewId);

    const profile = await app.inject({ method: "GET", url: `/users/${alice.id}`, headers: auth(bruno) });
    expect(profile.json<{ followersCount: number; reviewsCount: number }>()).toMatchObject({ followersCount: 1, reviewsCount: 1 });

    const followers = await app.inject({ method: "GET", url: "/followers?limit=1", headers: auth(alice) });
    const edges = followers.json<{ follower: Record<string, unknown> }[]>();
    expect(edges).toHaveLength(1);
    expect(edges[0]?.follower.id).toBe(bruno.id);
    expect(edges[0]?.follower).not.toHaveProperty("updatedAt");

    const nextPage = await app.inject({ method: "GET", url: "/followers?limit=1&offset=1", headers: auth(alice) });
    expect(nextPage.json<unknown[]>()).toHaveLength(0);

    const tooMany = await app.inject({ method: "GET", url: "/following?limit=501", headers: auth(bruno) });
    expect(tooMany.statusCode).toBe(400);
  });

  it("mostra a qualquer leitor logado quem segue e quem é seguido por outro leitor", async () => {
    const followers = await app.inject({ method: "GET", url: `/users/${alice.id}/followers`, headers: auth(bruno) });
    const followerEdges = followers.json<{ follower: Record<string, unknown> }[]>();
    expect(followerEdges.map((edge) => edge.follower.id)).toEqual([bruno.id]);
    expect(followerEdges[0]?.follower).not.toHaveProperty("email");

    const following = await app.inject({ method: "GET", url: `/users/${bruno.id}/following`, headers: auth(alice) });
    const followingEdges = following.json<{ following: Record<string, unknown> }[]>();
    expect(followingEdges.map((edge) => edge.following.id)).toEqual([alice.id]);
    expect(followingEdges[0]?.following).not.toHaveProperty("email");

    const anonymous = await app.inject({ method: "GET", url: `/users/${alice.id}/followers` });
    expect(anonymous.statusCode).toBe(401);

    const tooMany = await app.inject({ method: "GET", url: `/users/${alice.id}/following?limit=501`, headers: auth(bruno) });
    expect(tooMany.statusCode).toBe(400);
  });

  it("avisa quem foi seguido até o aviso ser visto", async () => {
    type RecentFollowers = {
      unseenCount: number;
      followers: { follower: Record<string, unknown>; followedAt: string; unseen: boolean }[];
    };
    const recentFor = async (user: TestUser) =>
      (await app.inject({ method: "GET", url: "/followers/recent", headers: auth(user) })).json<RecentFollowers>();

    const before = await recentFor(alice);
    expect(before.unseenCount).toBe(1);
    expect(before.followers[0]).toMatchObject({ unseen: true, follower: { id: bruno.id, name: bruno.name } });
    expect(before.followers[0]?.follower).not.toHaveProperty("email");

    expect(await recentFor(bruno)).toEqual({ unseenCount: 0, followers: [] });

    const seen = await app.inject({
      method: "POST",
      url: "/followers/seen",
      headers: auth(alice),
      payload: { until: before.followers[0]?.followedAt },
    });
    expect(seen.statusCode).toBe(204);

    const after = await recentFor(alice);
    expect(after.unseenCount).toBe(0);
    expect(after.followers[0]).toMatchObject({ unseen: false, follower: { id: bruno.id } });

    const invalid = await app.inject({ method: "POST", url: "/followers/seen", headers: auth(alice), payload: { until: "ontem" } });
    expect(invalid.statusCode).toBe(400);

    const anonymous = await app.inject({ method: "GET", url: "/followers/recent" });
    expect(anonymous.statusCode).toBe(401);
  });

  it("informa no aviso se a pessoa já foi seguida de volta", async () => {
    const followedBack = async () => {
      const recent = await app.inject({ method: "GET", url: "/followers/recent", headers: auth(alice) });
      return recent.json<{ followers: { followedBack: boolean }[] }>().followers[0]?.followedBack;
    };
    expect(await followedBack()).toBe(false);

    const follow = await app.inject({ method: "POST", url: `/users/${bruno.id}/follow`, headers: auth(alice) });
    expect(follow.statusCode).toBe(201);
    try {
      expect(await followedBack()).toBe(true);
    } finally {
      await app.inject({ method: "DELETE", url: `/users/${bruno.id}/unfollow`, headers: auth(alice) });
    }
  });

  it("volta a avisar quando outra pessoa segue depois do último aviso visto", async () => {
    const carla = await registerAndLogin("carla");
    try {
      const follow = await app.inject({ method: "POST", url: `/users/${alice.id}/follow`, headers: auth(carla) });
      expect(follow.statusCode).toBe(201);

      const recent = await app.inject({ method: "GET", url: "/followers/recent", headers: auth(alice) });
      const body = recent.json<{ unseenCount: number; followers: { follower: { id: string }; unseen: boolean }[] }>();

      expect(body.unseenCount).toBe(1);
      expect(body.followers.map((item) => [item.follower.id, item.unseen])).toEqual([
        [carla.id, true],
        [bruno.id, false],
      ]);
    } finally {
      await app.inject({ method: "DELETE", url: "/users/me", headers: auth(carla) });
    }
  });

  it("apaga a própria resenha", async () => {
    const res = await app.inject({ method: "DELETE", url: `/reviews/${reviewId}`, headers: auth(alice) });
    expect(res.statusCode).toBe(204);
  });
});

describe("IA e leitura quando o provedor não responde", () => {
  it("devolve a disponibilidade de leitura sem texto para um livro comum", async () => {
    const res = await app.inject({ method: "GET", url: `/reading/${BOOK_ID}`, headers: auth(alice) });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ kind: string }>();
    expect(["sample", "none"]).toContain(body.kind);
  }, 30000);

  it("não expõe o texto de um livro sem domínio público", async () => {
    const res = await app.inject({ method: "GET", url: `/reading/${BOOK_ID}/text`, headers: auth(alice) });
    expect(res.statusCode).toBe(404);
  });
});

describe("clássicos famosos", () => {
  it("exige login", async () => {
    const response = await app.inject({ method: "GET", url: "/reading/library/famous" });

    expect(response.statusCode).toBe(401);
  });

  it("entrega a seleção com capa, autor e idioma, pronta para abrir no leitor", async () => {
    const response = await app.inject({ method: "GET", url: "/reading/library/famous", headers: auth(alice) });
    const { items } = response.json();

    expect(response.statusCode).toBe(200);
    expect(items[0]).toMatchObject({ id: "PG55752", title: "Dom Casmurro", author: "Machado de Assis", language: "pt" });
    expect(items.every((item: { id: string; coverUrl: string | null }) => /^PG\d+$/.test(item.id) && item.coverUrl)).toBe(true);
    expect(items.some((item: { language: string }) => item.language === "en")).toBe(true);
  });
});

describe("tradução pela IA", () => {
  it("exige login e recusa pedidos fora do formato", async () => {
    const anonymous = await app.inject({ method: "POST", url: "/ai/translations", payload: { texts: ["Sea stories"] } });
    expect(anonymous.statusCode).toBe(401);

    const empty = await app.inject({ method: "POST", url: "/ai/translations", headers: auth(alice), payload: { texts: [] } });
    expect(empty.statusCode).toBe(400);

    const tooMany = await app.inject({
      method: "POST",
      url: "/ai/translations",
      headers: auth(alice),
      payload: { texts: Array.from({ length: 13 }, (_, index) => `Text ${index}`) },
    });
    expect(tooMany.statusCode).toBe(400);

    const tooLong = await app.inject({ method: "POST", url: "/ai/translations", headers: auth(alice), payload: { texts: ["a".repeat(8001)] } });
    expect(tooLong.statusCode).toBe(400);
  });
});

describe("exclusão de conta", () => {
  it("invalida o token depois de excluir a conta", async () => {
    const user = await registerAndLogin("carla");
    const deleted = await app.inject({ method: "DELETE", url: "/users/me", headers: auth(user) });
    expect(deleted.statusCode).toBe(204);

    const afterwards = await app.inject({ method: "GET", url: "/users/me", headers: auth(user) });
    expect(afterwards.statusCode).toBe(401);
  });
});
