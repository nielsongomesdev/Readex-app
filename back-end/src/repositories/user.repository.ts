import { prisma } from "../lib/prisma.js";

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
  isVerified: boolean;
}

export interface UpdateProfileData {
  name?: string;
  handle?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  monthlyGoal?: number;
  favoriteGenres?: string[];
}

export const publicUserSelect = {
  id: true,
  name: true,
  handle: true,
  bio: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const profileUserSelect = {
  id: true,
  name: true,
  email: true,
  handle: true,
  bio: true,
  avatarUrl: true,
  monthlyGoal: true,
  favoriteGenres: true,
  createdAt: true,
} as const;

export class UserRepository {
  async create(data: CreateUserData) {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: data.password,
        isVerified: data.isVerified,
      },
    });
  }

  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string) {
    return prisma.user.findUnique({ where: { id }, select: profileUserSelect });
  }

  async findAvatarUrl(id: string): Promise<string | null> {
    const user = await prisma.user.findUnique({ where: { id }, select: { avatarUrl: true } });
    return user?.avatarUrl ?? null;
  }

  async findWithPassword(id: string) {
    return prisma.user.findUnique({ where: { id }, select: { id: true, password: true } });
  }

  async findByHandle(handle: string) {
    return prisma.user.findUnique({ where: { handle }, select: { id: true } });
  }

  async updateProfile(id: string, data: UpdateProfileData) {
    return prisma.user.update({ where: { id }, data, select: profileUserSelect });
  }

  async findAllPublic() {
    return prisma.user.findMany({ select: publicUserSelect, orderBy: { createdAt: "desc" }, take: 50 });
  }

  async findPublicById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        ...publicUserSelect,
        _count: { select: { followers: true, following: true, reviews: true } },
      },
    });
  }

  async findUserBooksWithBook(userId: string) {
    return prisma.userBook.findMany({
      where: { userId },
      include: { book: true },
      orderBy: { updatedAt: "desc" },
    });
  }

  async countReviews(userId: string) {
    return prisma.review.count({ where: { userId } });
  }

  async countReviewsInPeriod(userId: string, start: Date, end: Date) {
    return prisma.review.count({
      where: {
        userId,
        createdAt: { gte: start, lt: end },
      },
    });
  }

  async findReviewsInPeriod(userId: string, start: Date, end: Date) {
    return prisma.review.findMany({
      where: { userId, createdAt: { gte: start, lt: end } },
      select: { id: true, createdAt: true },
    });
  }

  async claimUnverifiedAccount(id: string, hashedPassword: string) {
    return prisma.user.update({
      where: { id },
      data: { password: hashedPassword, isVerified: true, passwordResetToken: null, passwordResetExpiresAt: null },
    });
  }

  async setPasswordResetToken(id: string, tokenHash: string, expiresAt: Date) {
    return prisma.user.update({
      where: { id },
      data: { passwordResetToken: tokenHash, passwordResetExpiresAt: expiresAt },
    });
  }

  async findByPasswordResetToken(tokenHash: string) {
    return prisma.user.findUnique({ where: { passwordResetToken: tokenHash } });
  }

  async updatePassword(id: string, hashedPassword: string) {
    return prisma.user.update({
      where: { id },
      data: { password: hashedPassword, passwordResetToken: null, passwordResetExpiresAt: null },
    });
  }

  async completePasswordReset(id: string, hashedPassword: string) {
    return prisma.user.update({
      where: { id },
      data: { password: hashedPassword, isVerified: true, passwordResetToken: null, passwordResetExpiresAt: null },
    });
  }

  async deleteWithRelations(id: string) {
    await prisma.$transaction([
      prisma.aiUsage.updateMany({ where: { userId: id }, data: { userId: null } }),
      prisma.user.delete({ where: { id } }),
    ]);
  }
}
