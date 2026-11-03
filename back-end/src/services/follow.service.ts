import { FollowRepository } from "../repositories/follow.repository.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export class FollowService {
  private followRepository: FollowRepository;

  constructor() {
    this.followRepository = new FollowRepository();
  }

  async follow(followerId: string, followingId: string) {
    if (followerId === followingId) {
      throw new AppError("Você não pode seguir a si mesmo.");
    }

    const target = await prisma.user.findUnique({ where: { id: followingId }, select: { id: true } });
    if (!target) {
      throw new AppError("Usuário não encontrado.", 404);
    }

    const alreadyExists = await this.followRepository.exists(followerId, followingId);
    if (alreadyExists) {
      throw new AppError("Você já segue este usuário.", 409);
    }

    return this.followRepository.create(followerId, followingId);
  }

  async unfollow(followerId: string, followingId: string) {
    const alreadyExists = await this.followRepository.exists(followerId, followingId);
    if (!alreadyExists) {
      throw new AppError("Você não segue este usuário.", 404);
    }

    await this.followRepository.delete(followerId, followingId);
  }

  async getFollowers(userId: string) {
    return this.followRepository.getFollowers(userId);
  }

  async getFollowing(userId: string) {
    return this.followRepository.getFollowing(userId);
  }
}
