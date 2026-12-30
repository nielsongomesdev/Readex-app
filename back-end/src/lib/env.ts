import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Variável de ambiente obrigatória ausente: ${name}. Copie back-end/.env.example para back-end/.env e preencha os valores.`
    );
  }
  return value;
}

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const JWT_SECRET_MIN_LENGTH = 32;

function jwtSecret(): string {
  const value = required("JWT_SECRET");
  if (isProduction && value.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(`JWT_SECRET precisa ter pelo menos ${JWT_SECRET_MIN_LENGTH} caracteres em produção.`);
  }
  return value;
}

function gmailCredentials() {
  const clientId = process.env.GMAIL_CLIENT_ID ?? "";
  const clientSecret = process.env.GMAIL_CLIENT_SECRET ?? "";
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN ?? "";
  if (!clientId || !clientSecret || !refreshToken) return null;
  return { clientId, clientSecret, refreshToken };
}

function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes"].includes(value.trim().toLowerCase());
}

export function nonNegativeInteger(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`A variável ${name} precisa ser um número inteiro maior ou igual a zero.`);
  }
  return value;
}

export const env = {
  isProduction,
  port: Number(process.env.PORT ?? 3333),
  trustProxy: flag(process.env.TRUST_PROXY, isProduction),
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: jwtSecret(),
  appUrl: (process.env.APP_URL ?? "http://localhost:5173").replace(/\/$/, ""),
  corsOrigins: list(process.env.CORS_ORIGINS, [
    "http://localhost:5173",
    "https://readex-app.vercel.app",
  ]),
  gmail: gmailCredentials(),
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  mailFrom: process.env.MAIL_FROM ?? "Readex <onboarding@resend.dev>",
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? "",
  googleBooksApiKey: process.env.GOOGLE_BOOKS_API_KEY ?? "",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  aiProvider: (process.env.AI_PROVIDER ?? "").trim().toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  aiMonthlyLimit: nonNegativeInteger("AI_MONTHLY_LIMIT", process.env.AI_MONTHLY_LIMIT, 300),
  aiUserHourlyLimit: nonNegativeInteger("AI_USER_HOURLY_LIMIT", process.env.AI_USER_HOURLY_LIMIT, 20),
  aiUserDailyLimit: nonNegativeInteger("AI_USER_DAILY_LIMIT", process.env.AI_USER_DAILY_LIMIT, 40),
  aiTranslationDailyLimit: nonNegativeInteger("AI_TRANSLATION_DAILY_LIMIT", process.env.AI_TRANSLATION_DAILY_LIMIT, 500),
  aiTranslationUserHourlyLimit: nonNegativeInteger("AI_TRANSLATION_USER_HOURLY_LIMIT", process.env.AI_TRANSLATION_USER_HOURLY_LIMIT, 120),
};
