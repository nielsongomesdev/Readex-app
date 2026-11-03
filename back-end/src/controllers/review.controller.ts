import type { FastifyReply, FastifyRequest } from "fastify";
import { deleteReview, getReviews, saveReview, toggleLike, updateReview } from "../services/review.service.js";

interface ReviewBody {
  bookId: string;
  rating: number;
  comment?: string | null;
}

interface ReviewUpdateBody {
  rating: number;
  comment?: string | null;
}

export interface ReviewListQuery {
  bookId?: string;
  userId?: string;
  following?: string;
  limit?: number;
}

export async function addReviewController(request: FastifyRequest<{ Body: ReviewBody }>, reply: FastifyReply) {
  const { bookId, rating, comment } = request.body;
  const { review, created } = await saveReview({
    userId: request.user.sub,
    bookId,
    rating,
    comment: comment?.trim() || null,
  });
  return reply.status(created ? 201 : 200).send(review);
}

export async function listReviewsController(request: FastifyRequest<{ Querystring: ReviewListQuery }>, reply: FastifyReply) {
  const { bookId, userId, following, limit } = request.query;
  const currentUserId = request.user.sub;

  const reviews = await getReviews({
    bookId,
    userId: userId === "me" ? currentUserId : userId,
    followerId: following === "1" ? currentUserId : undefined,
    limit,
  });
  return reply.status(200).send(reviews);
}

export async function updateReviewController(
  request: FastifyRequest<{ Params: { id: string }; Body: ReviewUpdateBody }>,
  reply: FastifyReply
) {
  const review = await updateReview(
    request.params.id,
    request.user.sub,
    request.body.rating,
    request.body.comment?.trim() || null
  );
  return reply.status(200).send(review);
}

export async function deleteReviewController(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  await deleteReview(request.params.id, request.user.sub);
  return reply.status(204).send();
}

export async function toggleLikeController(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const result = await toggleLike(request.params.id, request.user.sub);
  return reply.status(200).send(result);
}
