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
  sanitizeForPrompt,
  stringListField,
  textField,
} from "./common.js";

export type ReviewAssistMode = "questions" | "polish";

export interface ReviewAssistInput {
  bookId: string;
  draft: string;
  rating: number;
  mode: ReviewAssistMode;
}

export const POLISH_MIN_DRAFT_LENGTH = 40;
const DRAFT_MAX = 5000;

const questionsSchema: JsonSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: { type: "string" },
      description: "De 3 a 4 perguntas curtas e específicas para ajudar o leitor a organizar a própria opinião sobre este livro, sem spoilers.",
    },
  },
  required: ["questions"],
};

const polishSchema: JsonSchema = {
  type: "object",
  properties: {
    polished: {
      type: "string",
      description: "O texto do leitor revisado: mesma opinião, mesma nota, mesma primeira pessoa; apenas clareza, gramática, pontuação e organização dos parágrafos.",
    },
    changes: {
      type: "array",
      items: { type: "string" },
      description: "De 2 a 4 itens curtos descrevendo o que foi ajustado.",
    },
  },
  required: ["polished", "changes"],
};

export function parseQuestions(raw: unknown): string[] {
  if (!isRecord(raw)) invalidOutput();
  return stringListField(raw, "questions", { min: 2, max: 4, itemMax: 300 });
}

export function parsePolish(raw: unknown): { polished: string; changes: string[] } {
  if (!isRecord(raw)) invalidOutput();
  return {
    polished: textField(raw, "polished", 1500),
    changes: stringListField(raw, "changes", { min: 1, max: 4, itemMax: 200 }),
  };
}

export async function assistReview(userId: string, input: ReviewAssistInput) {
  const book = await prisma.book.findUnique({
    where: { id: input.bookId },
    select: { title: true, author: true, description: true },
  });
  if (!book) {
    throw new AppError("Livro não encontrado. Abra o livro no Readex antes de pedir ajuda com a resenha.", 404);
  }

  const draft = sanitizeForPrompt(input.draft, DRAFT_MAX);

  if (input.mode === "polish" && draft.length < POLISH_MIN_DRAFT_LENGTH) {
    throw new AppError(`Escreva pelo menos ${POLISH_MIN_DRAFT_LENGTH} caracteres da sua resenha antes de pedir uma revisão.`);
  }

  const provider = requireProvider();
  await assertWithinLimits(userId);

  const bookLines = [
    `Livro: ${dados(book.title, 200)}`,
    `Autor(a): ${dados(book.author, 120)}`,
    book.description ? `Sinopse: ${dados(book.description, 1500)}` : "Sinopse: não informada.",
    `Nota que o leitor deu: ${input.rating}/5`,
  ];

  if (input.mode === "questions") {
    const raw = await provider.generateJson({
      systemInstruction: `${SYSTEM_BASE} Você ajuda o leitor a organizar a própria opinião sobre um livro que ele leu. Faça perguntas de reflexão específicas sobre este livro e sobre o que o leitor já escreveu; não responda às perguntas, não opine sobre o livro e não revele o final.`,
      prompt: [
        ...bookLines,
        draft ? `Rascunho atual da resenha do leitor: ${dados(draft, DRAFT_MAX)}` : "Rascunho atual da resenha: ainda vazio.",
        "",
        "Gere as perguntas seguindo o esquema. Se já houver rascunho, pergunte sobre o que ainda falta ou ficou vago nele.",
      ].join("\n"),
      schema: questionsSchema,
    });
    const questions = parseQuestions(raw);
    await recordUsage("review_assist", userId, provider);
    return { mode: "questions" as const, questions };
  }

  const raw = await provider.generateJson({
    systemInstruction: `${SYSTEM_BASE} Você revisa o texto de uma resenha escrita pelo leitor. Preserve integralmente a opinião, os argumentos, a nota, o tom e a primeira pessoa do leitor. É proibido acrescentar opiniões, fatos, elogios, críticas ou informações que não estejam no rascunho; apenas melhore clareza, gramática, pontuação e organização em parágrafos. Mantenha o texto em português do Brasil e com tamanho parecido ao original.`,
    prompt: [...bookLines, `Rascunho da resenha do leitor: ${dados(draft, DRAFT_MAX)}`, "", "Revise seguindo o esquema."].join("\n"),
    schema: polishSchema,
  });
  const result = parsePolish(raw);
  await recordUsage("review_assist", userId, provider);
  return { mode: "polish" as const, ...result };
}
