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
