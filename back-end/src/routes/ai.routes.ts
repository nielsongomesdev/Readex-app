import type { FastifyInstance } from "fastify";
import {
  aiStatusController,
  assistantMessageController,
  bookInsightController,
  clearConversationController,
  conversationController,
  readingProfileController,
  recommendationsController,
  reviewAssistController,
  translationController,
} from "../controllers/ai.controller.js";
import { authenticate } from "../plugins/authenticate.js";
import type { ReviewAssistInput } from "../services/ai.service.js";
import { TRANSLATION_MAX_TEXTS, TRANSLATION_MAX_TEXT_LENGTH } from "../services/ai/translation.js";

const aiRateLimit = { max: 30, timeWindow: "1 minute" };
const translationRateLimit = { max: 60, timeWindow: "1 minute" };

const refreshQuerySchema = {
  querystring: {
    type: "object",
    properties: {
      refresh: { type: "string", enum: ["0", "1"] },
    },
  },
} as const;

const insightSchema = {
  ...refreshQuerySchema,
  params: {
    type: "object",
    required: ["bookId"],
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64 },
    },
  },
} as const;

const assistantMessageSchema = {
  body: {
    type: "object",
    required: ["message"],
    additionalProperties: false,
    properties: {
      message: { type: "string", minLength: 1, maxLength: 1000 },
    },
  },
} as const;

const reviewAssistSchema = {
  body: {
    type: "object",
    required: ["bookId", "draft", "rating", "mode"],
    additionalProperties: false,
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64 },
      draft: { type: "string", maxLength: 5000 },
      rating: { type: "integer", minimum: 1, maximum: 5 },
      mode: { type: "string", enum: ["questions", "polish"] },
    },
  },
} as const;

const translationSchema = {
  body: {
    type: "object",
    required: ["texts"],
    additionalProperties: false,
    properties: {
      texts: {
        type: "array",
        minItems: 1,
        maxItems: TRANSLATION_MAX_TEXTS,
        items: { type: "string", minLength: 1, maxLength: TRANSLATION_MAX_TEXT_LENGTH },
      },
    },
  },
} as const;

export async function aiRoutes(app: FastifyInstance) {
  app.get("/ai/status", { onRequest: authenticate }, aiStatusController);

  app.get<{ Params: { bookId: string }; Querystring: { refresh?: string } }>(
    "/ai/books/:bookId/insights",
    { schema: insightSchema, onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    bookInsightController
  );

  app.get<{ Querystring: { refresh?: string } }>(
    "/ai/recommendations",
    { schema: refreshQuerySchema, onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    recommendationsController
  );

  app.get<{ Querystring: { refresh?: string } }>(
    "/ai/profile",
    { schema: refreshQuerySchema, onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    readingProfileController
  );

  app.get("/ai/assistant/conversation", { onRequest: authenticate, config: { rateLimit: aiRateLimit } }, conversationController);

  app.post<{ Body: { message: string } }>(
    "/ai/assistant/messages",
    { schema: assistantMessageSchema, onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    assistantMessageController
  );

  app.delete(
    "/ai/assistant/conversation",
    { onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    clearConversationController
  );

  app.post<{ Body: ReviewAssistInput }>(
    "/ai/reviews/assist",
    { schema: reviewAssistSchema, onRequest: authenticate, config: { rateLimit: aiRateLimit } },
    reviewAssistController
  );

  app.post<{ Body: { texts: string[] } }>(
    "/ai/translations",
    { schema: translationSchema, onRequest: authenticate, config: { rateLimit: translationRateLimit } },
    translationController
  );
}
