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

const seenSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    required: ["until"],
    properties: { until: { type: "string", format: "date-time" } },
  },
} as const;

type PageQuery = { Querystring: { limit?: number; offset?: number } };
type UserPageQuery = PageQuery & { Params: { id: string } };
type SeenBody = { Body: { until: string } };

export async function followRoutes(app: FastifyInstance) {
  const followController = new FollowController();

  app.post<{ Params: { id: string } }>("/users/:id/follow", { onRequest: authenticate }, followController.follow);
  app.delete<{ Params: { id: string } }>("/users/:id/unfollow", { onRequest: authenticate }, followController.unfollow);
  app.get<UserPageQuery>("/users/:id/followers", { schema: pageSchema, onRequest: authenticate }, followController.getUserFollowers);
  app.get<UserPageQuery>("/users/:id/following", { schema: pageSchema, onRequest: authenticate }, followController.getUserFollowing);
  app.get<PageQuery>("/followers", { schema: pageSchema, onRequest: authenticate }, followController.getFollowers);
  app.get("/followers/recent", { onRequest: authenticate }, followController.getRecentFollowers);
  app.post<SeenBody>("/followers/seen", { schema: seenSchema, onRequest: authenticate }, followController.markFollowersSeen);
  app.get<PageQuery>("/following", { schema: pageSchema, onRequest: authenticate }, followController.getFollowing);
}
