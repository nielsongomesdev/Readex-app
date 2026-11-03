import type { FastifyInstance } from "fastify";
import { getCatalogVolume, searchCatalog } from "../services/catalog.service.js";
import { authenticate } from "../plugins/authenticate.js";

const catalogRateLimit = { max: 120, timeWindow: "1 minute" };

const searchSchema = {
  querystring: {
    type: "object",
    required: ["q"],
    properties: {
      q: { type: "string", minLength: 1, maxLength: 200 },
      maxResults: { type: "integer", minimum: 1, maximum: 40 },
    },
  },
} as const;

const volumeSchema = {
  params: {
    type: "object",
    required: ["id"],
    properties: {
      id: { type: "string", minLength: 1, maxLength: 64, pattern: "^[A-Za-z0-9_-]+$" },
    },
  },
} as const;

export async function catalogRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { q: string; maxResults?: number } }>(
    "/catalog/search",
    { schema: searchSchema, onRequest: authenticate, config: { rateLimit: catalogRateLimit } },
    async (request, reply) => {
      const result = await searchCatalog(request.query.q, request.query.maxResults ?? 20);
      return reply.header("Cache-Control", "public, max-age=300").send(result);
    }
  );

  app.get<{ Params: { id: string } }>(
    "/catalog/volumes/:id",
    { schema: volumeSchema, onRequest: authenticate, config: { rateLimit: catalogRateLimit } },
    async (request, reply) => {
      const volume = await getCatalogVolume(request.params.id);
      return reply.header("Cache-Control", "public, max-age=3600").send(volume);
    }
  );
}
