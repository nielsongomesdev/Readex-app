import { env } from "./lib/env.js";
import { buildApp } from "./app.js";
import { checkDatabaseConnection } from "./lib/prisma.js";

const start = async () => {
  const app = await buildApp();
  try {
    const databaseOk = await checkDatabaseConnection();
    if (!databaseOk) {
      app.log.warn("Não foi possível conectar ao banco de dados na inicialização. Verifique DATABASE_URL.");
    }
    await app.listen({ port: env.port, host: "0.0.0.0" });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
