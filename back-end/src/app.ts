import { env } from "./lib/env.js";
import Fastify, { type FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyJwt from "@fastify/jwt";
import fastifyRateLimit from "@fastify/rate-limit";
import { errorHandler } from "./lib/errors.js";
import { checkDatabaseConnection } from "./lib/prisma.js";
import { clientAddress } from "./lib/client-address.js";
import { userRoutes } from "./routes/user.routes.js";
import { bookRoutes } from "./routes/book.routes.js";
import { shelfRoutes } from "./routes/shelf.routes.js";
import { reviewRoutes } from "./routes/review.routes.js";
import { followRoutes } from "./routes/follow.routes.js";
import { authRoutes } from "./routes/auth.routes.js";
import { aiRoutes } from "./routes/ai.routes.js";
import { catalogRoutes } from "./routes/catalog.routes.js";
import { readingRoutes } from "./routes/reading.routes.js";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Resource-Policy": "same-site",
};

export interface BuildAppOptions {
  logger?: boolean;
  rateLimitMax?: number;
  trustProxy?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const trustProxy = options.trustProxy ?? env.trustProxy;
  const app = Fastify({
    logger: options.logger ?? true,
    trustProxy,
    bodyLimit: 256 * 1024,
  });

  app.setErrorHandler(errorHandler);

  app.addHook("onSend", async (request, reply) => {
    for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
      if (!reply.hasHeader(header)) reply.header(header, value);
    }
    if (env.isProduction) {
      reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    if (request.headers.authorization && !reply.hasHeader("Cache-Control")) {
      reply.header("Cache-Control", "no-store");
    }
  });

  await app.register(fastifyCors, {
    origin: env.corsOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  await app.register(fastifyRateLimit, {
    global: true,
    max: options.rateLimitMax ?? 300,
    timeWindow: "1 minute",
    keyGenerator: (request) => clientAddress(request, trustProxy),
  });

  await app.register(fastifyJwt, {
    secret: env.jwtSecret,
  });

  await app.register(userRoutes);
  await app.register(bookRoutes);
  await app.register(shelfRoutes);
  await app.register(reviewRoutes);
  await app.register(followRoutes);
  await app.register(authRoutes);
  await app.register(aiRoutes);
  await app.register(catalogRoutes);
  await app.register(readingRoutes);

  app.get("/healthcheck", async (_request, reply) => {
    const databaseOk = await checkDatabaseConnection();
    const status = databaseOk ? "ok" : "degraded";
    return reply.status(databaseOk ? 200 : 503).send({
      status,
      database: databaseOk ? "connected" : "unreachable",
    });
  });

  return app;
}
