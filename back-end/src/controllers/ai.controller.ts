import type { FastifyReply, FastifyRequest } from "fastify";
import {
  assistReview,
  clearConversations,
  getAiStatus,
  getBookInsight,
  getConversation,
  getReadingProfile,
  getRecommendations,
  sendAssistantMessage,
  translateToPortuguese,
  type ReviewAssistInput,
} from "../services/ai.service.js";

type RefreshQuery = { Querystring: { refresh?: string } };

export async function aiStatusController(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send(getAiStatus());
}

export async function bookInsightController(
  request: FastifyRequest<{ Params: { bookId: string } } & RefreshQuery>,
  reply: FastifyReply
) {
  const forceRefresh = request.query.refresh === "1";
  const insight = await getBookInsight(request.params.bookId, request.user.sub, forceRefresh);
  return reply.status(200).send(insight);
}

export async function recommendationsController(request: FastifyRequest<RefreshQuery>, reply: FastifyReply) {
  const forceRefresh = request.query.refresh === "1";
  const recommendations = await getRecommendations(request.user.sub, forceRefresh);
  return reply.status(200).send(recommendations);
}

export async function readingProfileController(request: FastifyRequest<RefreshQuery>, reply: FastifyReply) {
  const forceRefresh = request.query.refresh === "1";
  const profile = await getReadingProfile(request.user.sub, forceRefresh);
  return reply.status(200).send(profile);
}

export async function conversationController(request: FastifyRequest, reply: FastifyReply) {
  const conversation = await getConversation(request.user.sub);
  return reply.status(200).send(conversation);
}

export async function assistantMessageController(
  request: FastifyRequest<{ Body: { message: string } }>,
  reply: FastifyReply
) {
  const result = await sendAssistantMessage(request.user.sub, request.body.message);
  return reply.status(200).send(result);
}

export async function clearConversationController(request: FastifyRequest, reply: FastifyReply) {
  await clearConversations(request.user.sub);
  return reply.status(204).send();
}

export async function reviewAssistController(request: FastifyRequest<{ Body: ReviewAssistInput }>, reply: FastifyReply) {
  const result = await assistReview(request.user.sub, request.body);
  return reply.status(200).send(result);
}

export async function translationController(request: FastifyRequest<{ Body: { texts: string[] } }>, reply: FastifyReply) {
  const translations = await translateToPortuguese(request.body.texts, request.user.sub);
  return reply.status(200).send({ translations });
}
