import type { FastifyInstance } from "fastify";
import {
  addReviewController,
  deleteReviewController,
  listReviewsController,
  toggleLikeController,
  updateReviewController,
  type ReviewListQuery,
} from "../controllers/review.controller.js";
import { authenticate } from "../plugins/authenticate.js";

const reviewSchema = {
  body: {
    type: "object",
    required: ["bookId", "rating"],
    additionalProperties: false,
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64 },
      rating: { type: "integer", minimum: 1, maximum: 5 },
      comment: { type: ["string", "null"], maxLength: 5000 },
    },
  },
} as const;

const reviewUpdateSchema = {
  params: {
    type: "object",
    required: ["id"],
    properties: { id: { type: "string", minLength: 1, maxLength: 64 } },
  },
  body: {
    type: "object",
    required: ["rating"],
    additionalProperties: false,
    properties: {
      rating: { type: "integer", minimum: 1, maximum: 5 },
      comment: { type: ["string", "null"], maxLength: 5000 },
    },
  },
} as const;

const reviewParamsSchema = {
  params: {
    type: "object",
    required: ["id"],
    properties: { id: { type: "string", minLength: 1, maxLength: 64 } },
  },
} as const;

const listSchema = {
  querystring: {
    type: "object",
    properties: {
      bookId: { type: "string", minLength: 1, maxLength: 64 },
      userId: { type: "string", minLength: 1, maxLength: 64 },
      following: { type: "string", enum: ["0", "1"] },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    },
  },
} as const;

export async function reviewRoutes(app: FastifyInstance) {
  app.get<{ Querystring: ReviewListQuery }>("/reviews", { schema: listSchema, onRequest: authenticate }, listReviewsController);
  app.post<{ Body: { bookId: string; rating: number; comment?: string | null } }>(
    "/reviews",
    { schema: reviewSchema, onRequest: authenticate },
    addReviewController
  );
  app.put<{ Params: { id: string }; Body: { rating: number; comment?: string | null } }>(
    "/reviews/:id",
    { schema: reviewUpdateSchema, onRequest: authenticate },
    updateReviewController
  );
  app.delete<{ Params: { id: string } }>(
    "/reviews/:id",
    { schema: reviewParamsSchema, onRequest: authenticate },
    deleteReviewController
  );
  app.post<{ Params: { id: string } }>(
    "/reviews/:id/like",
    { schema: reviewParamsSchema, onRequest: authenticate },
    toggleLikeController
  );
}
