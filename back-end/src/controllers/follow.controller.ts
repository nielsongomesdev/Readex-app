import type { FastifyReply, FastifyRequest } from "fastify";
import { FollowService } from "../services/follow.service.js";

type UserParams = { Params: { id: string } };

export class FollowController {
  private followService: FollowService;

  constructor() {
    this.followService = new FollowService();
  }

  follow = async (request: FastifyRequest<UserParams>, reply: FastifyReply) => {
    const follow = await this.followService.follow(request.user.sub, request.params.id);
    return reply.status(201).send(follow);
  };

  unfollow = async (request: FastifyRequest<UserParams>, reply: FastifyReply) => {
    await this.followService.unfollow(request.user.sub, request.params.id);
    return reply.status(204).send();
  };

  getFollowers = async (request: FastifyRequest, reply: FastifyReply) => {
    const followers = await this.followService.getFollowers(request.user.sub);
    return reply.status(200).send(followers);
  };

  getFollowing = async (request: FastifyRequest, reply: FastifyReply) => {
    const following = await this.followService.getFollowing(request.user.sub);
    return reply.status(200).send(following);
  };
}
