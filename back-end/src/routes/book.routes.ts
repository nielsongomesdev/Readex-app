import type { FastifyInstance } from "fastify";
import { BookController } from "../controllers/book.controller.js";
import { authenticate } from "../plugins/authenticate.js";
import type { UpsertBookData } from "../repositories/book.repository.js";

const bookSchema = {
  body: {
    type: "object",
    required: ["title", "author"],
    additionalProperties: false,
    properties: {
      id: { type: "string", minLength: 1, maxLength: 64, pattern: "^[A-Za-z0-9_-]+$" },
      title: { type: "string", minLength: 1, maxLength: 300 },
      author: { type: "string", minLength: 1, maxLength: 200 },
      description: { type: ["string", "null"], maxLength: 10000 },
      coverUrl: { type: ["string", "null"], maxLength: 2048 },
      pageCount: { type: ["integer", "null"], minimum: 1, maximum: 20000 },
      publisher: { type: ["string", "null"], maxLength: 200 },
      publishedYear: { type: ["integer", "null"], minimum: 0, maximum: 2100 },
      categories: { type: "array", maxItems: 5, items: { type: "string", minLength: 1, maxLength: 60 } },
    },
  },
} as const;

const searchSchema = {
  querystring: {
    type: "object",
    properties: {
      q: { type: "string", maxLength: 200 },
    },
  },
} as const;

export async function bookRoutes(app: FastifyInstance) {
  const bookController = new BookController();

  app.get<{ Querystring: { q?: string } }>("/books/search", { schema: searchSchema }, bookController.search);
  app.get("/books", bookController.list);
  app.get<{ Params: { id: string } }>("/books/:id", bookController.getById);
  app.post<{ Body: UpsertBookData }>("/books", { schema: bookSchema, onRequest: authenticate }, bookController.create);
}
