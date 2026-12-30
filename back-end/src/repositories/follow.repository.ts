import { prisma } from "../lib/prisma.js";
import { publicUserSelect } from "./user.repository.js";

export interface FollowPage {
  limit: number;
  offset: number;
}

export class FollowRepository {
  async exists(followerId: string, followingId: string): Promise<boolean> {
    const follow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: { followerId, followingId },
      },
      select: { createdAt: true },
    });

    return follow !== null;
  }

  async create(followerId: string, followingId: string) {
    return prisma.follow.create({
      data: { followerId, followingId },
    });
  }

  async delete(followerId: string, followingId: string): Promise<void> {
    await prisma.follow.delete({
      where: {
        followerId_followingId: { followerId, followingId },
      },
    });
  }

  async getFollowers(userId: string, page: FollowPage) {
    return prisma.follow.findMany({
      where: { followingId: userId },
      include: { follower: { select: publicUserSelect } },
      orderBy: { createdAt: "desc" },
      take: page.limit,
      skip: page.offset,
    });
  }

  async findFollowedAmong(userId: string, candidateIds: string[]): Promise<Set<string>> {
    if (candidateIds.length === 0) return new Set();
    const edges = await prisma.follow.findMany({
      where: { followerId: userId, followingId: { in: candidateIds } },
      select: { followingId: true },
    });
    return new Set(edges.map((edge) => edge.followingId));
  }

  async findFollowersSeenAt(userId: string): Promise<Date | null> {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { followersSeenAt: true } });
    return user?.followersSeenAt ?? null;
  }

  async countFollowersAfter(userId: string, seenAt: Date | null): Promise<number> {
    return prisma.follow.count({
      where: { followingId: userId, ...(seenAt ? { createdAt: { gt: seenAt } } : {}) },
    });
  }

  async advanceFollowersSeenAt(userId: string, seenAt: Date): Promise<void> {
    await prisma.user.updateMany({
      where: { id: userId, OR: [{ followersSeenAt: null }, { followersSeenAt: { lt: seenAt } }] },
      data: { followersSeenAt: seenAt },
    });
  }

  async getFollowing(userId: string, page: FollowPage) {
    return prisma.follow.findMany({
      where: { followerId: userId },
      include: { following: { select: publicUserSelect } },
      orderBy: { createdAt: "desc" },
      take: page.limit,
      skip: page.offset,
    });
  }
}
