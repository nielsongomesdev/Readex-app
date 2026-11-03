import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { Prisma } from "@prisma/client";
import { AiProviderError } from "./ai/provider.js";

export class AppError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

const DATABASE_UNAVAILABLE_CODES = new Set(["P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1011", "P1017"]);

function isDatabaseUnavailable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return DATABASE_UNAVAILABLE_CODES.has(error.code);
  }
  const message = error instanceof Error ? error.message : "";
  return /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|Can't reach database|tenant or user not found/i.test(message);
}

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof AppError || error instanceof AiProviderError) {
    return reply.status(error.statusCode).send({ error: error.message });
  }

  if (error.validation) {
    return reply.status(400).send({
      error: "Dados inválidos na requisição.",
      details: error.validation.map((issue) => `${issue.instancePath || "body"} ${issue.message ?? ""}`.trim()),
    });
  }

  if (error.statusCode === 429) {
    return reply.status(429).send({ error: "Muitas tentativas. Aguarde um instante e tente novamente." });
  }

  if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
    return reply.status(error.statusCode).send({ error: error.message });
  }

  if (isDatabaseUnavailable(error)) {
    request.log.error({ err: error }, "Banco de dados indisponível");
    return reply.status(503).send({
      error: "Banco de dados indisponível no momento. Tente novamente em instantes.",
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return reply.status(409).send({ error: "Registro já existe." });
    }
    if (error.code === "P2003") {
      return reply.status(400).send({ error: "Referência inválida: o registro relacionado não existe." });
    }
    if (error.code === "P2025") {
      return reply.status(404).send({ error: "Registro não encontrado." });
    }
  }

  request.log.error({ err: error }, "Erro interno");
  return reply.status(500).send({ error: "Erro interno do servidor." });
}
