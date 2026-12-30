import type { FastifyReply, FastifyRequest } from "fastify";
import { FollowService } from "../services/follow.service.js";

type UserParams = { Params: { id: string } };
type PageQuery = { Querystring: { limit?: number; offset?: number } };
type UserPageQuery = UserParams & PageQuery;
type SeenBody = { Body: { until: string } };

export const FOLLOW_PAGE_MAX = 500;

function pageFrom(query: PageQuery["Querystring"]) {
  return { limit: query.limit ?? FOLLOW_PAGE_MAX, offset: query.offset ?? 0 };
}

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

  getFollowers = async (request: FastifyRequest<PageQuery>, reply: FastifyReply) => {
    const followers = await this.followService.getFollowers(request.user.sub, pageFrom(request.query));
    return reply.status(200).send(followers);
  };

  getUserFollowers = async (request: FastifyRequest<UserPageQuery>, reply: FastifyReply) => {
    const followers = await this.followService.getFollowers(request.params.id, pageFrom(request.query));
    return reply.status(200).send(followers);
  };

  getUserFollowing = async (request: FastifyRequest<UserPageQuery>, reply: FastifyReply) => {
    const following = await this.followService.getFollowing(request.params.id, pageFrom(request.query));
    return reply.status(200).send(following);
  };

  getRecentFollowers = async (request: FastifyRequest, reply: FastifyReply) => {
    const recent = await this.followService.getRecentFollowers(request.user.sub);
    return reply.status(200).send(recent);
  };

  markFollowersSeen = async (request: FastifyRequest<SeenBody>, reply: FastifyReply) => {
    await this.followService.markFollowersSeen(request.user.sub, new Date(request.body.until));
    return reply.status(204).send();
  };

  getFollowing = async (request: FastifyRequest<PageQuery>, reply: FastifyReply) => {
    const following = await this.followService.getFollowing(request.user.sub, pageFrom(request.query));
    return reply.status(200).send(following);
  };
}
