import { FollowRepository, type FollowPage } from "../repositories/follow.repository.js";
import { withAvatarReference } from "../lib/avatar.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export const RECENT_FOLLOWERS_LIMIT = 20;

export function isUnseen(followedAt: Date, seenAt: Date | null): boolean {
  return !seenAt || followedAt > seenAt;
}

export function seenUntil(requested: Date, now: Date): Date {
  return requested > now ? now : requested;
}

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

  async getFollowers(userId: string, page: FollowPage) {
    const edges = await this.followRepository.getFollowers(userId, page);
    return edges.map((edge) => ({ ...edge, follower: withAvatarReference(edge.follower) }));
  }

  async getRecentFollowers(userId: string) {
    const seenAt = await this.followRepository.findFollowersSeenAt(userId);
    const [edges, unseenCount] = await Promise.all([
      this.followRepository.getFollowers(userId, { limit: RECENT_FOLLOWERS_LIMIT, offset: 0 }),
      this.followRepository.countFollowersAfter(userId, seenAt),
    ]);
    const followedBack = await this.followRepository.findFollowedAmong(
      userId,
      edges.map((edge) => edge.followerId)
    );
    return {
      unseenCount,
      followers: edges.map((edge) => ({
        follower: withAvatarReference(edge.follower),
        followedAt: edge.createdAt,
        unseen: isUnseen(edge.createdAt, seenAt),
        followedBack: followedBack.has(edge.followerId),
      })),
    };
  }

  async markFollowersSeen(userId: string, until: Date, now = new Date()) {
    await this.followRepository.advanceFollowersSeenAt(userId, seenUntil(until, now));
  }

  async getFollowing(userId: string, page: FollowPage) {
    const edges = await this.followRepository.getFollowing(userId, page);
    return edges.map((edge) => ({ ...edge, following: withAvatarReference(edge.following) }));
  }
}
