import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyReply, FastifyRequest } from "fastify";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("../lib/prisma.js", () => ({ prisma: { user: { findUnique } } }));

const { authenticate } = await import("./authenticate.js");
const { sessionVersion } = await import("../lib/session.js");

const CURRENT_HASH = "$2a$10$hash-atual";
const PREVIOUS_HASH = "$2a$10$hash-anterior";

function fakeReply() {
  const reply = { statusCode: 200, status: vi.fn(), send: vi.fn() };
  reply.status.mockImplementation((code: number) => {
    reply.statusCode = code;
    return reply;
  });
  reply.send.mockReturnValue(reply);
  return reply;
}

function fakeRequest(sv?: string) {
  return { jwtVerify: vi.fn().mockResolvedValue(undefined), user: { sub: "user-1", name: "Ana", email: "ana@readex.test", sv } };
}

async function run(request: ReturnType<typeof fakeRequest>) {
  const reply = fakeReply();
  await authenticate(request as unknown as FastifyRequest, reply as unknown as FastifyReply);
  return reply;
}

beforeEach(() => findUnique.mockReset());

describe("authenticate", () => {
  it("aceita o token emitido com a senha atual", async () => {
    findUnique.mockResolvedValue({ password: CURRENT_HASH });
    const reply = await run(fakeRequest(sessionVersion(CURRENT_HASH)));
    expect(reply.status).not.toHaveBeenCalled();
  });

  it("recusa o token emitido antes da troca ou redefinição de senha", async () => {
    findUnique.mockResolvedValue({ password: CURRENT_HASH });
    const reply = await run(fakeRequest(sessionVersion(PREVIOUS_HASH)));
    expect(reply.statusCode).toBe(401);
  });

  it("recusa o token de uma conta excluída", async () => {
    findUnique.mockResolvedValue(null);
    const reply = await run(fakeRequest(sessionVersion(CURRENT_HASH)));
    expect(reply.statusCode).toBe(401);
  });

  it("recusa token inválido sem consultar o banco", async () => {
    const request = fakeRequest();
    request.jwtVerify.mockRejectedValue(new Error("assinatura inválida"));
    const reply = await run(request);
    expect(reply.statusCode).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
