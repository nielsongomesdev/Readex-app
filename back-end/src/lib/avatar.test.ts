import { describe, expect, it } from "vitest";
import { avatarReference, decodeInlineAvatar, withAvatarReference } from "./avatar.js";

const UPDATED_AT = new Date("2026-12-29T12:00:00Z");
const INLINE = "data:image/webp;base64,UklGRg==";

describe("avatar nas listas", () => {
  it("troca a imagem embutida por uma referência curta e versionada", () => {
    const reference = avatarReference({ id: "u1", avatarUrl: INLINE, updatedAt: UPDATED_AT });
    expect(reference).toBe(`/users/u1/avatar?v=${UPDATED_AT.getTime().toString(36)}`);
  });

  it("mantém preset e ausência de avatar como estão", () => {
    expect(avatarReference({ id: "u1", avatarUrl: "preset:mascot-3", updatedAt: UPDATED_AT })).toBe("preset:mascot-3");
    expect(avatarReference({ id: "u1", avatarUrl: null, updatedAt: UPDATED_AT })).toBeNull();
  });

  it("não devolve a data de atualização do usuário", () => {
    const user = withAvatarReference({ id: "u1", name: "Capitu", avatarUrl: INLINE, updatedAt: UPDATED_AT });
    expect(user).toEqual({ id: "u1", name: "Capitu", avatarUrl: expect.stringContaining("/users/u1/avatar") });
  });
});

describe("decodeInlineAvatar", () => {
  it("devolve os bytes e o tipo da imagem", () => {
    const image = decodeInlineAvatar(INLINE);
    expect(image?.contentType).toBe("image/webp");
    expect(image?.bytes.toString("latin1")).toBe("RIFF");
  });

  it("recusa preset, vazio e tipos fora da lista", () => {
    expect(decodeInlineAvatar("preset:mascot-3")).toBeNull();
    expect(decodeInlineAvatar(null)).toBeNull();
    expect(decodeInlineAvatar("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(decodeInlineAvatar("data:text/html;base64,PGI+")).toBeNull();
  });
});
