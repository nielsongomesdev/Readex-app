import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ supabaseUrl: "https://projeto.supabase.test", supabaseAnonKey: "anon-key" }));
vi.mock("../lib/env.js", () => ({ env }));

const findOrCreateVerifiedUser = vi.hoisted(() => vi.fn());
vi.mock("./external-login.js", () => ({ findOrCreateVerifiedUser }));
vi.mock("../repositories/user.repository.js", () => ({ UserRepository: class {} }));

const { SocialService } = await import("./social.service.js");

const EMAIL = "capitu@readex.test";

function stubSupabaseUser(user: object) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(user), { status: 200 })));
}

afterEach(() => {
  vi.unstubAllGlobals();
  findOrCreateVerifiedUser.mockReset();
});

describe("login social pelo Supabase", () => {
  it("aceita conta criada pelo Google com e-mail confirmado", async () => {
    stubSupabaseUser({ email: EMAIL, email_confirmed_at: "2026-12-01T10:00:00Z", app_metadata: { provider: "google" } });
    findOrCreateVerifiedUser.mockResolvedValue({ id: "u1" });

    await expect(new SocialService().handleSupabaseAccessToken("token")).resolves.toEqual({ id: "u1" });
  });

  it("recusa conta criada por e-mail e senha no Supabase com o e-mail de outra pessoa", async () => {
    stubSupabaseUser({ email: EMAIL, email_confirmed_at: "2026-12-01T10:00:00Z", app_metadata: { provider: "email" } });

    await expect(new SocialService().handleSupabaseAccessToken("token")).rejects.toMatchObject({ statusCode: 401 });
    expect(findOrCreateVerifiedUser).not.toHaveBeenCalled();
  });

  it("recusa e-mail não confirmado", async () => {
    stubSupabaseUser({ email: EMAIL, email_confirmed_at: null, app_metadata: { provider: "google" } });
    await expect(new SocialService().handleSupabaseAccessToken("token")).rejects.toMatchObject({ statusCode: 401 });
  });

  it("responde 503 quando o Supabase não responde a tempo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError")));
    await expect(new SocialService().handleSupabaseAccessToken("token")).rejects.toMatchObject({ statusCode: 503 });
  });
});
