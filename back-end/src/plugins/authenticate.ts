import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma.js";
import { isSessionCurrent } from "../lib/session.js";

const INVALID_SESSION = { error: "Sessão inválida. Entre novamente." };

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ error: "Não autorizado. Token inválido ou ausente." });
  }

  const user = await prisma.user.findUnique({ where: { id: request.user.sub }, select: { password: true } });
  if (!user || !isSessionCurrent(request.user.sv, user.password)) {
    return reply.status(401).send(INVALID_SESSION);
  }
}
