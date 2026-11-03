import type { FastifyRequest, FastifyReply } from "fastify";
import { addBookToShelf, getUserShelf, removeBookFromShelf, type ShelfStatus } from "../services/shelf.service.js";

interface ShelfBody {
  bookId: string;
  status: ShelfStatus;
  pagesRead?: number;
}

export async function addToShelfController(request: FastifyRequest<{ Body: ShelfBody }>, reply: FastifyReply) {
  const { bookId, status, pagesRead } = request.body;
  const shelfItem = await addBookToShelf(request.user.sub, bookId, status, pagesRead ?? 0);
  return reply.status(201).send(shelfItem);
}

export async function getUserShelfController(request: FastifyRequest, reply: FastifyReply) {
  const shelf = await getUserShelf(request.user.sub);
  return reply.status(200).send(shelf);
}

export async function removeFromShelfController(
  request: FastifyRequest<{ Params: { bookId: string } }>,
  reply: FastifyReply
) {
  await removeBookFromShelf(request.user.sub, request.params.bookId);
  return reply.status(204).send();
}
