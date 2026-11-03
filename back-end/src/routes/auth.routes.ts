import type { FastifyInstance } from "fastify";
import { AuthController } from "../controllers/auth.controller.js";

const authRateLimit = { max: 10, timeWindow: "1 minute" };

const socialSchema = {
  body: {
    type: "object",
    required: ["access_token"],
    additionalProperties: false,
    properties: {
      access_token: { type: "string", minLength: 10, maxLength: 4096 },
    },
  },
} as const;

const forgotPasswordSchema = {
  body: {
    type: "object",
    required: ["email"],
    additionalProperties: false,
    properties: {
      email: { type: "string", format: "email", maxLength: 254 },
    },
  },
} as const;

const resetPasswordSchema = {
  body: {
    type: "object",
    required: ["token", "password"],
    additionalProperties: false,
    properties: {
      token: { type: "string", minLength: 32, maxLength: 128 },
      password: { type: "string", minLength: 8, maxLength: 128 },
    },
  },
} as const;

export async function authRoutes(app: FastifyInstance) {
  const authController = new AuthController();

  app.post("/auth/social", { schema: socialSchema, config: { rateLimit: authRateLimit } }, authController.social);
  app.post("/auth/google", { schema: socialSchema, config: { rateLimit: authRateLimit } }, authController.google);
  app.post(
    "/auth/forgot-password",
    { schema: forgotPasswordSchema, config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    authController.forgotPassword
  );
  app.post(
    "/auth/reset-password",
    { schema: resetPasswordSchema, config: { rateLimit: authRateLimit } },
    authController.resetPassword
  );
}
