import type { FastifyInstance } from "fastify";
import { FOLLOW_PAGE_MAX, FollowController } from "../controllers/follow.controller.js";
import { authenticate } from "../plugins/authenticate.js";

const pageSchema = {
  querystring: {
    type: "object",
    additionalProperties: false,
    properties: {
      limit: { type: "integer", minimum: 1, maximum: FOLLOW_PAGE_MAX },
      offset: { type: "integer", minimum: 0 },
    },
  },
} as const;

type PageQuery = { Querystring: { limit?: number; offset?: number } };

export async function followRoutes(app: FastifyInstance) {
  const followController = new FollowController();

  app.post<{ Params: { id: string } }>("/users/:id/follow", { onRequest: authenticate }, followController.follow);
  app.delete<{ Params: { id: string } }>("/users/:id/unfollow", { onRequest: authenticate }, followController.unfollow);
  app.get<PageQuery>("/followers", { schema: pageSchema, onRequest: authenticate }, followController.getFollowers);
  app.get<PageQuery>("/following", { schema: pageSchema, onRequest: authenticate }, followController.getFollowing);
}
