import { prisma } from "../../lib/prisma.js";
import type { JsonSchema } from "../../lib/ai/provider.js";
import {
  CACHE_TTL_MS,
  SYSTEM_BASE,
  assertWithinLimits,
  describePreferences,
  describeReviews,
  describeShelf,
  invalidOutput,
  isRecord,
  loadReaderContext,
  recordUsage,
  requireProvider,
  shelfSignature,
  stringField,
  stringListField,
  type ReaderContext,
} from "./common.js";

export const PROFILE_MINIMUM_BOOKS = 2;

const SIGNATURE_VERSION = "v1:";

export interface ProfileStats {
  booksRead: number;
  booksReading: number;
  wantToRead: number;
  reviewsCount: number;
  averageRating: number | null;
  pagesRead: number;
  topCategories: { name: string; count: number }[];
  topAuthors: { name: string; count: number }[];
}

export interface ProfileContent {
  headline: string;
  summary: string;
  traits: string[];
  strengths: string[];
  diversify: { suggestion: string; why: string }[];
  nextStep: string;
}

const profileSchema: JsonSchema = {
  type: "object",
  properties: {
    headline: { type: "string", description: "Um título curto (até 8 palavras) que resuma o perfil literário deste leitor." },
    summary: {
      type: "string",
      description: "De 2 a 4 frases específicas sobre os hábitos e gostos do leitor, citando livros, autores ou notas da lista.",
    },
    traits: { type: "array", items: { type: "string" }, description: "De 3 a 5 traços do leitor, cada um com até 4 palavras." },
    strengths: {
      type: "array",
      items: { type: "string" },
      description: "De 2 a 3 frases sobre o que o leitor já faz bem, com base nos dados.",
    },
    diversify: {
      type: "array",
      description: "De 2 a 3 sugestões para diversificar as leituras.",
      items: {
        type: "object",
        properties: {
          suggestion: { type: "string", description: "A sugestão em uma frase (gênero, autor, formato ou tema), sem inventar títulos." },
          why: { type: "string", description: "Por que faz sentido para este leitor, citando um dado da lista." },
        },
        required: ["suggestion", "why"],
      },
    },
    nextStep: { type: "string", description: "Um próximo passo concreto e pequeno para a semana, em uma frase." },
  },
  required: ["headline", "summary", "traits", "strengths", "diversify", "nextStep"],
};

export function isProfileInsufficient(input: { shelfCount: number; reviewCount: number }): boolean {
  return input.shelfCount < PROFILE_MINIMUM_BOOKS && input.reviewCount === 0;
}

function topCounts(values: string[], limit: number): { name: string; count: number }[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const value of values) {
    const name = value.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = counts.get(key) ?? { name, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

export function computeProfileStats(context: ReaderContext): ProfileStats {
  const ratings = context.reviews.map((review) => review.rating);
  const averageRating = ratings.length ? Math.round((ratings.reduce((sum, value) => sum + value, 0) / ratings.length) * 10) / 10 : null;
  return {
    booksRead: context.shelf.filter((item) => item.status === "Lido").length,
    booksReading: context.shelf.filter((item) => item.status === "Lendo").length,
    wantToRead: context.shelf.filter((item) => item.status === "Quero Ler").length,
    reviewsCount: context.reviewCount,
    averageRating,
    pagesRead: context.shelf.reduce((sum, item) => sum + item.pagesRead, 0),
    topCategories: topCounts(
      context.shelf.flatMap((item) => item.categories),
      5
    ),
    topAuthors: topCounts(
      context.shelf.map((item) => item.author),
      5
    ),
  };
}

export function parseProfile(raw: unknown): ProfileContent {
  if (!isRecord(raw)) invalidOutput();
  if (!Array.isArray(raw.diversify)) invalidOutput();
  const diversify = raw.diversify
    .filter(isRecord)
    .map((item) => ({
      suggestion: typeof item.suggestion === "string" ? item.suggestion.replace(/\s+/g, " ").trim().slice(0, 300) : "",
      why: typeof item.why === "string" ? item.why.replace(/\s+/g, " ").trim().slice(0, 300) : "",
    }))
    .filter((item) => item.suggestion && item.why)
    .slice(0, 3);
  if (diversify.length < 1) invalidOutput();

  return {
    headline: stringField(raw, "headline", 120),
    summary: stringField(raw, "summary", 900),
    traits: stringListField(raw, "traits", { min: 2, max: 5, itemMax: 40 }),
    strengths: stringListField(raw, "strengths", { min: 1, max: 3, itemMax: 300 }),
    diversify,
    nextStep: stringField(raw, "nextStep", 300),
  };
}

export async function getReadingProfile(userId: string, forceRefresh = false) {
  const context = await loadReaderContext(userId, 40, 20);
  const stats = computeProfileStats(context);
  const minimum = { books: PROFILE_MINIMUM_BOOKS };

  if (isProfileInsufficient({ shelfCount: context.shelf.length, reviewCount: context.reviewCount })) {
    return { status: "insufficient" as const, stats, profile: null, cached: false, generatedAt: null, minimum };
  }

  const signature = SIGNATURE_VERSION + shelfSignature(context);
  const cached = await prisma.userAiProfile.findUnique({ where: { userId } });
  const isFresh = cached && Date.now() - cached.updatedAt.getTime() < CACHE_TTL_MS;

  if (cached && !forceRefresh && cached.signature === signature && isFresh) {
    return {
      status: "ready" as const,
      stats,
      profile: cached.content as unknown as ProfileContent,
      cached: true,
      generatedAt: cached.updatedAt,
      minimum,
    };
  }

  const provider = requireProvider();
  await assertWithinLimits(userId);

  const raw = await provider.generateJson({
    systemInstruction: `${SYSTEM_BASE} Você vai descrever o perfil literário de um leitor. Toda frase precisa se apoiar em um dado concreto da lista (um título, autor, categoria, status, nota ou comentário). É proibido inventar estatísticas, inferir hábitos que não aparecem nos dados ou usar frases genéricas que serviriam para qualquer pessoa. Fale com o leitor na segunda pessoa (você).`,
    prompt: [
      `Primeiro nome do leitor: ${context.firstName}`,
      "",
      "Estante (status e progresso):",
      describeShelf(context),
      "",
      "Resenhas (nota e comentário):",
      describeReviews(context),
      "",
      describePreferences(context),
      "",
      `Números calculados pelo sistema: ${stats.booksRead} lidos, ${stats.booksReading} em andamento, ${stats.wantToRead} para ler, ${stats.reviewsCount} resenhas, nota média ${stats.averageRating ?? "sem notas"}, ${stats.pagesRead} páginas registradas.`,
      "",
      "Monte o perfil literário seguindo o esquema. Se os dados forem poucos, diga isso com clareza em vez de preencher com generalidades.",
    ].join("\n"),
    schema: profileSchema,
  });

  const profile = parseProfile(raw);

  const saved = await prisma.userAiProfile.upsert({
    where: { userId },
    update: { provider: provider.name, model: provider.model, signature, content: profile as object },
    create: { userId, provider: provider.name, model: provider.model, signature, content: profile as object },
  });

  await recordUsage("profile", userId, provider);

  return { status: "ready" as const, stats, profile, cached: false, generatedAt: saved.updatedAt, minimum };
}
