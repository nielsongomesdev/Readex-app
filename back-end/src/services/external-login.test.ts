import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import type { UserRepository } from "../repositories/user.repository.js";
import { findOrCreateVerifiedUser } from "./external-login.js";

const IDENTITY = { email: "capitu@readex.test", name: "Capitu" };
const ATTACKER_PASSWORD = "senha-do-invasor";

function repositoryWith(existing: object | null) {
  return {
    findByEmail: vi.fn().mockResolvedValue(existing),
    create: vi.fn(async (data: object) => ({ id: "novo", ...data })),
    claimUnverifiedAccount: vi.fn(async (id: string, password: string) => ({ id, password, isVerified: true })),
  };
}

function asRepository(repository: ReturnType<typeof repositoryWith>) {
  return repository as unknown as UserRepository;
}

describe("findOrCreateVerifiedUser", () => {
  it("cria a conta já verificada quando o e-mail é novo", async () => {
    const repository = repositoryWith(null);
    await findOrCreateVerifiedUser(asRepository(repository), IDENTITY);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ ...IDENTITY, isVerified: true }));
  });

  it("devolve a conta existente quando o e-mail já foi comprovado", async () => {
    const existing = { id: "u1", isVerified: true, password: "hash" };
    const repository = repositoryWith(existing);
    const user = await findOrCreateVerifiedUser(asRepository(repository), IDENTITY);
    expect(user).toBe(existing);
    expect(repository.claimUnverifiedAccount).not.toHaveBeenCalled();
  });

  it("descarta a senha de quem pré-cadastrou o e-mail sem comprová-lo", async () => {
    const attackerHash = await bcrypt.hash(ATTACKER_PASSWORD, 4);
    const repository = repositoryWith({ id: "u1", isVerified: false, password: attackerHash });

    const user = await findOrCreateVerifiedUser(asRepository(repository), IDENTITY);

    expect(repository.claimUnverifiedAccount).toHaveBeenCalledWith("u1", expect.any(String));
    expect(user.password).not.toBe(attackerHash);
    expect(await bcrypt.compare(ATTACKER_PASSWORD, user.password)).toBe(false);
  });
});
