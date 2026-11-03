import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { JsonSchema } from "../../lib/ai/provider.js";
import {
  CACHE_TTL_MS,
  SYSTEM_BASE,
  assertWithinLimits,
  bookSuggestionItemSchema,
  describePreferences,
  describeReviews,
  describeShelf,
  invalidOutput,
  isRecord,
  loadReaderContext,
  parseBookSuggestions,
  recordUsage,
  requireProvider,
  shelfSignature,
  shelfTitles,
  verifyBooksInCatalog,
  type VerifiedBook,
} from "./common.js";

export interface RecommendationContent {
  items: VerifiedBook[];
}

const SIGNATURE_VERSION = "v2:";

const recommendationSchema: JsonSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      description: "Exatamente 6 livros reais e publicados, diferentes dos que o leitor já tem na estante.",
      items: bookSuggestionItemSchema,
    },
  },
  required: ["items"],
};

export async function getRecommendations(userId: string, forceRefresh = false) {
  const context = await loadReaderContext(userId, 40, 10);

  if (context.shelf.length === 0 && context.reviewCount === 0) {
    throw new AppError("Adicione livros à sua estante ou escreva uma resenha para receber recomendações.", 422);
  }

  const signature = SIGNATURE_VERSION + shelfSignature(context);
  const cached = await prisma.userRecommendation.findUnique({ where: { userId } });
  const isFresh = cached && Date.now() - cached.updatedAt.getTime() < CACHE_TTL_MS;

  if (cached && !forceRefresh && cached.shelfSignature === signature && isFresh) {
    return { ...(cached.content as unknown as RecommendationContent), cached: true, generatedAt: cached.updatedAt };
  }

  const provider = requireProvider();
  await assertWithinLimits(userId);

  const raw = await provider.generateJson({
    systemInstruction: `${SYSTEM_BASE} Recomende apenas livros reais e publicados, nunca os que o leitor já tem na estante. Dê preferência a obras com edição em português. Cada justificativa deve citar explicitamente um livro, autor, gênero ou nota da lista do leitor.`,
    prompt: [
      "Estante do leitor:",
      describeShelf(context),
      "",
      "Resenhas recentes do leitor:",
      describeReviews(context),
      "",
      describePreferences(context),
      "",
      "Recomende exatamente 6 livros seguindo o esquema, variando autores e sem repetir títulos.",
    ].join("\n"),
    schema: recommendationSchema,
  });

  if (!isRecord(raw)) invalidOutput();
  const suggestions = parseBookSuggestions(raw.items, 6);
  if (suggestions.length === 0) invalidOutput();

  const verified = await verifyBooksInCatalog(suggestions, shelfTitles(context));
  const content: RecommendationContent = {
    items: verified.filter((item) => item.volumeId !== null).slice(0, 4),
  };

  const saved = await prisma.userRecommendation.upsert({
    where: { userId },
    update: { provider: provider.name, model: provider.model, shelfSignature: signature, content: content as object },
    create: { userId, provider: provider.name, model: provider.model, shelfSignature: signature, content: content as object },
  });

  await recordUsage("recommendations", userId, provider);

  return { ...content, cached: false, generatedAt: saved.updatedAt };
}
