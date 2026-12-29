import { describe, expect, it } from "vitest";
import { isSessionCurrent, sessionVersion } from "./session.js";

const OLD_HASH = "$2a$10$hash-da-senha-antiga";
const NEW_HASH = "$2a$10$hash-da-senha-nova";

describe("versão da sessão", () => {
  it("muda quando a senha muda e não expõe o hash", () => {
    expect(sessionVersion(OLD_HASH)).not.toBe(sessionVersion(NEW_HASH));
    expect(sessionVersion(OLD_HASH)).toMatch(/^[0-9a-f]{16}$/);
    expect(OLD_HASH).not.toContain(sessionVersion(OLD_HASH));
  });

  it("aceita o token emitido com a senha atual", () => {
    expect(isSessionCurrent(sessionVersion(OLD_HASH), OLD_HASH)).toBe(true);
  });

  it("recusa o token emitido antes da troca de senha", () => {
    expect(isSessionCurrent(sessionVersion(OLD_HASH), NEW_HASH)).toBe(false);
  });

  it("mantém válidos os tokens emitidos antes de existir versão de sessão", () => {
    expect(isSessionCurrent(undefined, NEW_HASH)).toBe(true);
  });
});
