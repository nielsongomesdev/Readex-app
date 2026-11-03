import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { JsonSchema } from "../../lib/ai/provider.js";
import {
  SYSTEM_BASE,
  assertWithinLimits,
  bookSuggestionItemSchema,
  dados,
  describePreferences,
  describeReviews,
  describeShelf,
  invalidOutput,
  isRecord,
  loadReaderContext,
  parseBookSuggestions,
  recordUsage,
  requireProvider,
  sanitizeForPrompt,
  shelfTitles,
  stringListField,
  textField,
  verifyBooksInCatalog,
  type VerifiedBook,
} from "./common.js";
import { computeProfileStats } from "./profile.js";

const HISTORY_LIMIT = 10;
const CONVERSATION_MESSAGE_LIMIT = 60;
const MESSAGE_MAX = 1000;
const REPLY_MAX = 1600;

export interface AssistantMeta {
  suggestedBooks: VerifiedBook[];
  followUps: string[];
}

interface AssistantOutput {
  reply: string;
  suggestedBooks: { title: string; author: string; reason: string }[];
  followUps: string[];
}

const assistantSchema: JsonSchema = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description:
        "Resposta ao leitor em português do Brasil com no máximo 1200 caracteres. Use markdown simples: parágrafos separados por linha em branco, **negrito** para destacar, linhas iniciadas com '- ' para listas e '## ' para títulos curtos quando ajudar a organizar.",
    },
    suggestedBooks: {
      type: "array",
      description:
        "Todo livro que a resposta sugerir ao leitor e que ele ainda não tem na estante, até 3 itens, livros reais e publicados. Lista vazia apenas quando a resposta não sugerir nenhum livro.",
      items: bookSuggestionItemSchema,
    },
    followUps: {
      type: "array",
      items: { type: "string" },
      description: "Até 3 próximas perguntas curtas que o leitor poderia fazer, escritas na primeira pessoa do leitor.",
    },
  },
  required: ["reply", "suggestedBooks", "followUps"],
};

export function parseAssistantOutput(raw: unknown): AssistantOutput {
  if (!isRecord(raw)) invalidOutput();
  return {
    reply: textField(raw, "reply", REPLY_MAX),
    suggestedBooks: parseBookSuggestions(raw.suggestedBooks ?? [], 3),
    followUps: Array.isArray(raw.followUps) ? stringListField(raw, "followUps", { min: 0, max: 3, itemMax: 120 }) : [],
  };
}

function serializeMessage(message: { id: string; role: string; content: string; meta: unknown; createdAt: Date }) {
  return {
    id: message.id,
    role: message.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: message.content,
    meta: message.meta ?? null,
    createdAt: message.createdAt,
  };
}

async function findLatestConversation(userId: string) {
  return prisma.aiConversation.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
}

export async function getConversation(userId: string) {
  const conversation = await findLatestConversation(userId);
  if (!conversation) {
    return { id: null, messages: [] };
  }

  const messages = await prisma.aiMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "desc" },
    take: CONVERSATION_MESSAGE_LIMIT,
  });

  return { id: conversation.id, messages: messages.reverse().map(serializeMessage) };
}

export async function clearConversations(userId: string) {
  await prisma.aiConversation.deleteMany({ where: { userId } });
}

export async function sendAssistantMessage(userId: string, rawMessage: string) {
  const message = sanitizeForPrompt(rawMessage, MESSAGE_MAX);
  if (!message) {
    throw new AppError("Escreva uma pergunta para o assistente.");
  }

  const provider = requireProvider();
  await assertWithinLimits(userId);

  const existing = await findLatestConversation(userId);
  const history = existing
    ? (
        await prisma.aiMessage.findMany({
          where: { conversationId: existing.id },
          orderBy: { createdAt: "desc" },
          take: HISTORY_LIMIT,
        })
      ).reverse()
    : [];

  const context = await loadReaderContext(userId, 40, 20);
  const stats = computeProfileStats(context);

  const now = new Date();
  const readThisMonth = context.shelf.filter(
    (item) =>
      item.status === "Lido" &&
      item.updatedAt.getFullYear() === now.getFullYear() &&
      item.updatedAt.getMonth() === now.getMonth()
  ).length;

  const historyLines = history.map((item) =>
    item.role === "assistant" ? `Assistente: ${sanitizeForPrompt(item.content, 1200)}` : `Leitor: ${dados(item.content, MESSAGE_MAX)}`
  );

  const raw = await provider.generateJson({
    systemInstruction: `${SYSTEM_BASE} Você conversa com o leitor sobre leitura, livros e a biblioteca dele dentro do Readex. Responda apenas sobre esses assuntos; se o pedido fugir do tema, explique gentilmente que só ajuda com leituras. Quando faltar informação para responder, diga isso com clareza e sugira o que o leitor pode registrar no app. Nunca crie metas, planos obrigatórios ou compromissos: apenas sugira, e deixe claro que o leitor decide. Quando recomendar livros, use títulos reais, e todo livro sugerido na resposta precisa aparecer também em suggestedBooks com título, título original e autor. Para comparar livros, apoie-se apenas em título, autor, categorias, sinopse conhecida e nas notas e comentários do próprio leitor.`,
    prompt: [
      `Primeiro nome do leitor: ${context.firstName}`,
      "",
      "Estante do leitor:",
      describeShelf(context),
      "",
      "Resenhas do leitor:",
      describeReviews(context),
      "",
      describePreferences(context),
      "",
      `Resumo do mês: ${readThisMonth} livro(s) concluído(s) neste mês de uma meta de ${context.monthlyGoal}; ${stats.booksReading} em andamento; ${stats.pagesRead} páginas registradas no total.`,
      "",
      "Histórico recente da conversa:",
      historyLines.length ? historyLines.join("\n") : "(início da conversa)",
      "",
      `Nova mensagem do leitor: ${dados(message, MESSAGE_MAX)}`,
      "",
      "Responda seguindo o esquema.",
    ].join("\n"),
    schema: assistantSchema,
  });

  const output = parseAssistantOutput(raw);
  const verified = await verifyBooksInCatalog(output.suggestedBooks, shelfTitles(context));
  const meta: AssistantMeta = {
    suggestedBooks: verified.filter((item) => item.volumeId !== null),
    followUps: output.followUps,
  };

  const conversationId =
    existing?.id ??
    (
      await prisma.aiConversation.create({
        data: { userId, title: message.slice(0, 80) },
        select: { id: true },
      })
    ).id;

  const [userMessage, assistantMessage] = await prisma.$transaction([
    prisma.aiMessage.create({ data: { conversationId, role: "user", content: message } }),
    prisma.aiMessage.create({
      data: { conversationId, role: "assistant", content: output.reply, meta: meta as object },
    }),
    prisma.aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
  ]);

  await recordUsage("assistant", userId, provider);

  return {
    conversationId,
    userMessage: serializeMessage(userMessage),
    assistantMessage: serializeMessage(assistantMessage),
  };
}
