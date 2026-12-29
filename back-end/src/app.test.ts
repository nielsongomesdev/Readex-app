import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
  it("registra um livro e depois só completa campos vazios", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/books",
      headers: auth(alice),
      payload: { id: BOOK_ID, title: "Livro de QA", author: "Autora Teste", coverUrl: COVER_URL },
    });
    expect(created.statusCode).toBe(201);

    const filled = await app.inject({
      method: "POST",
      url: "/books",
      headers: auth(bruno),
      payload: { id: BOOK_ID, title: "Título alterado", author: "Outro", pageCount: 300, publisher: "Editora QA" },
    });
    expect(filled.statusCode).toBe(200);
    const body = filled.json<{ title: string; author: string; pageCount: number; publisher: string }>();
    expect(body.title).toBe("Livro de QA");
    expect(body.author).toBe("Autora Teste");
    expect(body.pageCount).toBe(300);
    expect(body.publisher).toBe("Editora QA");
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

describe("exclusão de conta", () => {
  it("invalida o token depois de excluir a conta", async () => {
    const user = await registerAndLogin("carla");
    const deleted = await app.inject({ method: "DELETE", url: "/users/me", headers: auth(user) });
    expect(deleted.statusCode).toBe(204);

    const afterwards = await app.inject({ method: "GET", url: "/users/me", headers: auth(user) });
    expect(afterwards.statusCode).toBe(401);
  });
});
