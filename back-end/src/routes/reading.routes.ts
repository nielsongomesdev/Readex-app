import type { FastifyInstance } from "fastify";
import { authenticate } from "../plugins/authenticate.js";
import { getFamousClassics, getPublicDomainLibrary, getReadingAvailability, getReadingText } from "../services/reading.service.js";

const readingRateLimit = { max: 60, timeWindow: "1 minute" };

const librarySchema = {
  querystring: {
    type: "object",
    properties: {
      language: { type: "string", enum: ["pt", "en"] },
      page: { type: "integer", minimum: 1, maximum: 50 },
      topic: { type: "string", minLength: 2, maxLength: 40 },
    },
  },
} as const;

const bookParamsSchema = {
  params: {
    type: "object",
    required: ["bookId"],
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64, pattern: "^[A-Za-z0-9_-]+$" },
    },
  },
} as const;

interface LibraryQuery {
  language?: "pt" | "en";
  page?: number;
  topic?: string;
}

export async function readingRoutes(app: FastifyInstance) {
  app.get<{ Querystring: LibraryQuery }>(
    "/reading/library",
    { schema: librarySchema, onRequest: authenticate, config: { rateLimit: readingRateLimit } },
    async (request, reply) => {
      const { language = "pt", page = 1, topic } = request.query;
      const library = await getPublicDomainLibrary(language, page, topic?.trim() || undefined);
      return reply.send(library);
    }
  );

  app.get("/reading/library/famous", { onRequest: authenticate, config: { rateLimit: readingRateLimit } }, async (_request, reply) => {
    return reply.header("Cache-Control", "private, max-age=3600").send({ items: getFamousClassics() });
  });

  app.get<{ Params: { bookId: string } }>(
    "/reading/:bookId",
    { schema: bookParamsSchema, onRequest: authenticate, config: { rateLimit: readingRateLimit } },
    async (request, reply) => {
      const availability = await getReadingAvailability(request.params.bookId);
      return reply.send(availability);
    }
  );

  app.get<{ Params: { bookId: string } }>(
    "/reading/:bookId/text",
    { schema: bookParamsSchema, onRequest: authenticate, config: { rateLimit: readingRateLimit } },
    async (request, reply) => {
      const text = await getReadingText(request.params.bookId);
      return reply.header("Cache-Control", "private, max-age=86400").send(text);
    }
  );
}
