import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";
import { withAvatarReference, type AvatarOwner } from "../lib/avatar.js";

interface ReviewInput {
  userId: string;
  bookId: string;
  rating: number;
  comment: string | null;
}

export interface ReviewFilters {
  bookId?: string | undefined;
  userId?: string | undefined;
  followerId?: string | undefined;
  limit?: number | undefined;
}

const reviewInclude = {
  user: { select: { id: true, name: true, avatarUrl: true, updatedAt: true } },
  book: { select: { id: true, title: true, author: true, coverUrl: true } },
  likes: { select: { userId: true } },
} as const;

function presentReview<T extends { user: AvatarOwner }>(review: T) {
  return { ...review, user: withAvatarReference(review.user) };
}

export async function saveReview(data: ReviewInput) {
  const book = await prisma.book.findUnique({ where: { id: data.bookId }, select: { id: true } });
  if (!book) {
    throw new AppError("Livro não encontrado. Cadastre o livro antes de avaliá-lo.", 404);
  }

  const existing = await prisma.review.findFirst({
    where: { userId: data.userId, bookId: data.bookId },
    select: { id: true },
  });

  if (existing) {
    const review = await prisma.review.update({
      where: { id: existing.id },
      data: { rating: data.rating, comment: data.comment },
      include: reviewInclude,
    });
    return { review: presentReview(review), created: false };
  }

  const review = await prisma.review.create({
    data: {
      userId: data.userId,
      bookId: data.bookId,
      rating: data.rating,
      comment: data.comment,
    },
    include: reviewInclude,
  });
  return { review: presentReview(review), created: true };
}

export async function getReviews(filters: ReviewFilters = {}) {
  const where: Record<string, unknown> = {};
  if (filters.bookId) where.bookId = filters.bookId;
  if (filters.userId) where.userId = filters.userId;
  if (filters.followerId) where.user = { followers: { some: { followerId: filters.followerId } } };

  const reviews = await prisma.review.findMany({
    where,
    include: reviewInclude,
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
  });
  return reviews.map(presentReview);
}

async function findOwnedReview(reviewId: string, userId: string) {
  const review = await prisma.review.findUnique({ where: { id: reviewId }, select: { id: true, userId: true } });
  if (!review) {
    throw new AppError("Avaliação não encontrada.", 404);
  }
  if (review.userId !== userId) {
    throw new AppError("Você só pode alterar as suas próprias resenhas.", 403);
  }
  return review;
}

export async function updateReview(reviewId: string, userId: string, rating: number, comment: string | null) {
  await findOwnedReview(reviewId, userId);
  const review = await prisma.review.update({
    where: { id: reviewId },
    data: { rating, comment },
    include: reviewInclude,
  });
  return presentReview(review);
}

export async function deleteReview(reviewId: string, userId: string) {
  await findOwnedReview(reviewId, userId);
  await prisma.$transaction([
    prisma.like.deleteMany({ where: { reviewId } }),
    prisma.review.delete({ where: { id: reviewId } }),
  ]);
}

export async function toggleLike(reviewId: string, userId: string) {
  const review = await prisma.review.findUnique({ where: { id: reviewId }, select: { id: true } });
  if (!review) {
    throw new AppError("Avaliação não encontrada.", 404);
  }

  const existing = await prisma.like.findUnique({ where: { userId_reviewId: { userId, reviewId } } });

  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
    return { liked: false };
  }

  await prisma.like.create({ data: { reviewId, userId } });
  return { liked: true };
}
