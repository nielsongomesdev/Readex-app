import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { UserRepository } from "../repositories/user.repository.js";
import { AppError } from "../lib/errors.js";
import { env } from "../lib/env.js";

interface SupabaseUserResponse {
  email?: string;
  user_metadata?: { full_name?: string; name?: string };
}

export class SocialService {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  async handleSupabaseAccessToken(accessToken: string) {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      throw new AppError("Login social não está configurado neste servidor.", 503);
    }

    const response = await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env.supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new AppError("Não foi possível validar o login social. Tente novamente.", 401);
    }

    const data = (await response.json()) as SupabaseUserResponse;
    const email = data.email?.trim().toLowerCase();
    const name = data.user_metadata?.full_name || data.user_metadata?.name || email || "Leitor";

    if (!email) {
      throw new AppError("O provedor de login não retornou um e-mail.", 401);
    }

    const existing = await this.userRepository.findByEmail(email);
    if (existing) return existing;

    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashed = await bcrypt.hash(randomPassword, 10);
    return this.userRepository.create({ name, email, password: hashed });
  }
}
