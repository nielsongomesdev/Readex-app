import crypto from "node:crypto";
import type { FastifyReply } from "fastify";
import { env } from "./env.js";

const SESSION_TTL = "7d";
const SESSION_VERSION_LENGTH = 16;

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  password: string;
}

export function sessionVersion(passwordHash: string): string {
  return crypto.createHmac("sha256", env.jwtSecret).update(passwordHash).digest("hex").slice(0, SESSION_VERSION_LENGTH);
}

export function isSessionCurrent(tokenVersion: string | undefined, passwordHash: string): boolean {
  return tokenVersion === undefined || tokenVersion === sessionVersion(passwordHash);
}

export function signSession(reply: FastifyReply, user: SessionUser): Promise<string> {
  return reply.jwtSign(
    { name: user.name, email: user.email, sv: sessionVersion(user.password) },
    { sign: { sub: user.id, expiresIn: SESSION_TTL } }
  );
}
