import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ error: "Não autorizado. Token inválido ou ausente." });
  }

  const user = await prisma.user.findUnique({ where: { id: request.user.sub }, select: { id: true } });
  if (!user) {
    return reply.status(401).send({ error: "Sessão inválida. Entre novamente." });
  }
}
