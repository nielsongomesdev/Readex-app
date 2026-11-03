import type { FastifyInstance } from "fastify";
import {
  addToShelfController,
  getUserShelfController,
  removeFromShelfController,
} from "../controllers/shelf.controller.js";
import { authenticate } from "../plugins/authenticate.js";
import { SHELF_STATUSES, type ShelfStatus } from "../services/shelf.service.js";

const shelfSchema = {
  body: {
    type: "object",
    required: ["bookId", "status"],
    additionalProperties: false,
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64 },
      status: { type: "string", enum: [...SHELF_STATUSES] },
      pagesRead: { type: "integer", minimum: 0, maximum: 100000 },
    },
  },
} as const;

export async function shelfRoutes(app: FastifyInstance) {
  app.post<{ Body: { bookId: string; status: ShelfStatus; pagesRead?: number } }>("/shelf", { schema: shelfSchema, onRequest: authenticate }, addToShelfController);
  app.get("/shelf", { onRequest: authenticate }, getUserShelfController);
  app.delete<{ Params: { bookId: string } }>("/shelf/:bookId", { onRequest: authenticate }, removeFromShelfController);
}
