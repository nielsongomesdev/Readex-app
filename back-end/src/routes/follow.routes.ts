import type { FastifyInstance } from "fastify";
import { FollowController } from "../controllers/follow.controller.js";
import { authenticate } from "../plugins/authenticate.js";

export async function followRoutes(app: FastifyInstance) {
  const followController = new FollowController();

  app.post<{ Params: { id: string } }>("/users/:id/follow", { onRequest: authenticate }, followController.follow);
  app.delete<{ Params: { id: string } }>("/users/:id/unfollow", { onRequest: authenticate }, followController.unfollow);
  app.get("/followers", { onRequest: authenticate }, followController.getFollowers);
  app.get("/following", { onRequest: authenticate }, followController.getFollowing);
}
