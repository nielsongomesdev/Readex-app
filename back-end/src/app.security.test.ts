import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("./lib/prisma.js", () => ({
  prisma: { user: { findUnique } },
  checkDatabaseConnection: vi.fn().mockResolvedValue(true),
}));

const { buildApp } = await import("./app.js");

const PASSWORD = "senha-de-teste-123";
const REAL_CLIENT_ADDRESS = "203.0.113.20";
const BCRYPT_TEST_ROUNDS = 4;

let app: FastifyInstance;

async function storedUser(password: string) {
  return {
    id: "u1",
    name: "Capitu",
    email: "capitu@readex.test",
    password: await bcrypt.hash(password, BCRYPT_TEST_ROUNDS),
    createdAt: new Date(),
  };
}

async function login(): Promise<string> {
  const response = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: "capitu@readex.test", password: PASSWORD },
  });
  return response.json<{ token: string }>().token;
}

afterEach(async () => {
  await app.close();
  findUnique.mockReset();
});

describe("sessão depois da troca de senha", () => {
  beforeEach(async () => {
    app = await buildApp({ logger: false, rateLimitMax: 1000 });
  });

  it("o token continua valendo enquanto a senha é a mesma", async () => {
    findUnique.mockResolvedValue(await storedUser(PASSWORD));
    const token = await login();

    const response = await app.inject({ method: "GET", url: "/users/me", headers: { authorization: `Bearer ${token}` } });

    expect(response.statusCode).toBe(200);
  });

  it("o token antigo é recusado assim que a senha muda", async () => {
    findUnique.mockResolvedValue(await storedUser(PASSWORD));
    const token = await login();
    findUnique.mockResolvedValue(await storedUser("senha-nova-depois-do-reset"));

    const response = await app.inject({ method: "GET", url: "/users/me", headers: { authorization: `Bearer ${token}` } });

    expect(response.statusCode).toBe(401);
  });
});

describe("rotas removidas", () => {
  it("não expõe mais a verificação por código, que revelava e-mails cadastrados", async () => {
    app = await buildApp({ logger: false });
    const response = await app.inject({
      method: "POST",
      url: "/users/verify",
      payload: { email: "capitu@readex.test", code: "123456" },
    });
    expect(response.statusCode).toBe(404);
  });
});

describe("limite de requisições atrás da borda", () => {
  const LIMIT = 2;

  function healthcheckFrom(forwardedFor: string) {
    return app.inject({
      method: "GET",
      url: "/healthcheck",
      headers: { "x-forwarded-for": forwardedFor, "cf-connecting-ip": REAL_CLIENT_ADDRESS },
    });
  }

  it("trocar o X-Forwarded-For não zera a contagem do mesmo cliente", async () => {
    app = await buildApp({ logger: false, rateLimitMax: LIMIT, trustProxy: true });

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= LIMIT + 1; attempt += 1) {
      statuses.push((await healthcheckFrom(`198.51.100.${attempt}`)).statusCode);
    }

    expect(statuses).toEqual([200, 200, 429]);
  });
});
