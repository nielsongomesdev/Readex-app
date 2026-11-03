import type { FastifyInstance } from "fastify";
import { UserController } from "../controllers/user.controller.js";
import { authenticate } from "../plugins/authenticate.js";
import type { UpdateProfileInput } from "../services/user.service.js";

const authRateLimit = { max: 10, timeWindow: "1 minute" };

const createUserSchema = {
  body: {
    type: "object",
    required: ["name", "email", "password"],
    additionalProperties: false,
    properties: {
      name: { type: "string", minLength: 2, maxLength: 120 },
      email: { type: "string", format: "email", maxLength: 254 },
      password: { type: "string", minLength: 8, maxLength: 128 },
    },
  },
} as const;

const loginSchema = {
  body: {
    type: "object",
    required: ["email", "password"],
    additionalProperties: false,
    properties: {
      email: { type: "string", maxLength: 254 },
      password: { type: "string", maxLength: 128 },
    },
  },
} as const;

const verifySchema = {
  body: {
    type: "object",
    required: ["email", "code"],
    additionalProperties: false,
    properties: {
      email: { type: "string", maxLength: 254 },
      code: { type: "string", minLength: 4, maxLength: 12 },
    },
  },
} as const;

const updateProfileSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,
    properties: {
      name: { type: "string", minLength: 2, maxLength: 120 },
      handle: { type: "string", maxLength: 31 },
      bio: { type: "string", maxLength: 280 },
      avatarUrl: { type: "string", maxLength: 64000 },
      monthlyGoal: { type: "integer", minimum: 1, maximum: 100 },
      favoriteGenres: {
        type: "array",
        maxItems: 10,
        items: { type: "string", minLength: 2, maxLength: 40 },
      },
    },
  },
} as const;

const changePasswordSchema = {
  body: {
    type: "object",
    required: ["currentPassword", "newPassword"],
    additionalProperties: false,
    properties: {
      currentPassword: { type: "string", minLength: 1, maxLength: 128 },
      newPassword: { type: "string", minLength: 8, maxLength: 128 },
    },
  },
} as const;

const userParamsSchema = {
  params: {
    type: "object",
    required: ["id"],
    properties: {
      id: { type: "string", minLength: 1, maxLength: 64 },
    },
  },
} as const;

export async function userRoutes(app: FastifyInstance) {
  const userController = new UserController();

  app.post("/users", { schema: createUserSchema, config: { rateLimit: authRateLimit } }, userController.create);
  app.post("/users/verify", { schema: verifySchema, config: { rateLimit: authRateLimit } }, userController.verify);
  app.post("/login", { schema: loginSchema, config: { rateLimit: authRateLimit } }, userController.login);

  app.get("/users", { onRequest: authenticate }, userController.list);
  app.get("/users/dashboard", { onRequest: authenticate }, userController.getDashboard);
  app.get("/users/me", { onRequest: authenticate }, userController.getProfile);
  app.get("/users/me/stats", { onRequest: authenticate }, userController.getStats);
  app.patch<{ Body: UpdateProfileInput }>(
    "/users/me",
    { schema: updateProfileSchema, onRequest: authenticate },
    userController.updateProfile
  );
  app.patch<{ Body: { currentPassword: string; newPassword: string } }>(
    "/users/me/password",
    { schema: changePasswordSchema, onRequest: authenticate, config: { rateLimit: authRateLimit } },
    userController.changePassword
  );
  app.delete("/users/me", { onRequest: authenticate }, userController.deleteAccount);
  app.get<{ Params: { id: string } }>("/users/:id", { schema: userParamsSchema, onRequest: authenticate }, userController.getPublic);
}
