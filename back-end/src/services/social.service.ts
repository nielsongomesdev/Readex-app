import { UserRepository } from "../repositories/user.repository.js";
import { AppError } from "../lib/errors.js";
import { env } from "../lib/env.js";
import { findOrCreateVerifiedUser } from "./external-login.js";

const REQUEST_TIMEOUT_MS = 8000;
const TRUSTED_PROVIDER = "google";

interface SupabaseUserResponse {
  email?: string;
  email_confirmed_at?: string | null;
  app_metadata?: { provider?: string };
  user_metadata?: { full_name?: string; name?: string };
}

function signedUpWithTrustedProvider(user: SupabaseUserResponse): boolean {
  return Boolean(user.email_confirmed_at) && user.app_metadata?.provider === TRUSTED_PROVIDER;
}

async function fetchSupabaseUser(accessToken: string): Promise<Response> {
  try {
    return await fetch(`${env.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env.supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new AppError("O login social está indisponível no momento. Tente novamente.", 503);
  }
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

    const response = await fetchSupabaseUser(accessToken);

    if (!response.ok) {
      throw new AppError("Não foi possível validar o login social. Tente novamente.", 401);
    }

    const data = (await response.json()) as SupabaseUserResponse;
    const email = data.email?.trim().toLowerCase();
    const name = data.user_metadata?.full_name || data.user_metadata?.name || email || "Leitor";

    if (!email || !signedUpWithTrustedProvider(data)) {
      throw new AppError("O provedor de login não confirmou o seu e-mail.", 401);
    }

    return findOrCreateVerifiedUser(this.userRepository, { email, name });
  }
}
