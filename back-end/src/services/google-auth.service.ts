import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { UserRepository } from "../repositories/user.repository.js";
import { AppError } from "../lib/errors.js";
import { env } from "../lib/env.js";

interface GoogleTokenInfo {
  aud?: string;
  azp?: string;
  scope?: string;
  expires_in?: string;
  email?: string;
  email_verified?: string;
}

interface GoogleUserInfo {
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
}

const REQUEST_TIMEOUT_MS = 8000;

async function fetchGoogle<T>(url: string, accessToken?: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new AppError("Não foi possível validar o login com Google. Tente novamente.", 401);
  }
  return (await response.json()) as T;
}

export class GoogleAuthService {
  private userRepository = new UserRepository();

  async authenticate(accessToken: string) {
    if (!env.googleClientId) {
      throw new AppError("Login com Google não está configurado neste servidor.", 503);
    }

    const tokenInfo = await fetchGoogle<GoogleTokenInfo>(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );

    const audience = tokenInfo.azp ?? tokenInfo.aud;
    if (audience !== env.googleClientId) {
      throw new AppError("Token do Google não pertence a este aplicativo.", 401);
    }
    if (!tokenInfo.expires_in || Number(tokenInfo.expires_in) <= 0) {
      throw new AppError("O login com Google expirou. Tente novamente.", 401);
    }

    const profile = await fetchGoogle<GoogleUserInfo>(
      "https://openidconnect.googleapis.com/v1/userinfo",
      accessToken
    );

    const email = (profile.email ?? tokenInfo.email ?? "").trim().toLowerCase();
    const verified = profile.email_verified ?? tokenInfo.email_verified === "true";
    if (!email || !verified) {
      throw new AppError("Sua conta Google precisa ter um e-mail verificado.", 401);
    }

    const existing = await this.userRepository.findByEmail(email);
    if (existing) return existing;

    const name = profile.name?.trim() || profile.given_name?.trim() || email.split("@")[0] || "Leitor";
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashed = await bcrypt.hash(randomPassword, 10);
    return this.userRepository.create({ name, email, password: hashed });
  }
}
