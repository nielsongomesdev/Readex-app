import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { JsonSchema } from "../../lib/ai/provider.js";
import {
  SYSTEM_BASE,
  assertWithinLimits,
  dados,
  invalidOutput,
  isRecord,
  recordUsage,
  requireProvider,
  stringField,
  stringListField,
} from "./common.js";

export interface BookInsightContent {
  summary: string;
  themes: string[];
  idealFor: string;
  discussionQuestions: string[];
  readingTip: string;
}

const insightSchema: JsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string", description: "Resumo do livro em até 3 frases, sem revelar o final ou reviravoltas." },
    themes: { type: "array", items: { type: "string" }, description: "De 3 a 5 temas centrais, cada um com até 4 palavras." },
    idealFor: { type: "string", description: "Uma frase descrevendo para quem o livro é indicado." },
    discussionQuestions: { type: "array", items: { type: "string" }, description: "Exatamente 3 perguntas para discussão ou resenha, sem spoilers." },
    readingTip: { type: "string", description: "Uma dica curta para aproveitar melhor a leitura." },
  },
  required: ["summary", "themes", "idealFor", "discussionQuestions", "readingTip"],
};

export function parseInsight(raw: unknown): BookInsightContent {
  if (!isRecord(raw)) invalidOutput();
  return {
    summary: stringField(raw, "summary", 900),
    themes: stringListField(raw, "themes", { min: 2, max: 5, itemMax: 60 }),
    idealFor: stringField(raw, "idealFor", 300),
    discussionQuestions: stringListField(raw, "discussionQuestions", { min: 2, max: 3, itemMax: 300 }),
    readingTip: stringField(raw, "readingTip", 300),
  };
}

export async function getBookInsight(bookId: string, userId: string, forceRefresh = false) {
  const cached = await prisma.bookInsight.findUnique({ where: { bookId } });
  if (cached && !forceRefresh) {
    return { ...(cached.content as unknown as BookInsightContent), cached: true, generatedAt: cached.updatedAt };
  }

  const provider = requireProvider();
  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) {
    throw new AppError("Livro não encontrado. Cadastre o livro antes de pedir insights.", 404);
  }

  await assertWithinLimits(userId);

  const raw = await provider.generateJson({
    systemInstruction: `${SYSTEM_BASE} Nunca revele o final nem reviravoltas da obra. Se não conhecer o livro com segurança, baseie-se apenas na sinopse fornecida.`,
    prompt: [
      `Livro: ${dados(book.title, 200)}`,
      `Autor(a): ${dados(book.author, 120)}`,
      book.description ? `Sinopse: ${dados(book.description, 2500)}` : "Sinopse: não informada.",
      "Gere os insights pedidos no esquema, em português do Brasil com todos os acentos e cedilhas.",
    ].join("\n"),
    schema: insightSchema,
  });

  const content = parseInsight(raw);

  const saved = await prisma.bookInsight.upsert({
    where: { bookId },
    update: { provider: provider.name, model: provider.model, content: content as object },
    create: { bookId, provider: provider.name, model: provider.model, content: content as object },
  });

  await recordUsage("book_insight", userId, provider);

  return { ...content, cached: false, generatedAt: saved.updatedAt };
}
