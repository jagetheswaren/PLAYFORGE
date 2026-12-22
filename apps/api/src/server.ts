import http from "node:http";
import { createPlayforgeApp, createPlayforgeEngine } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDatabase } from "./db/index.js";
import { attachSocketServer } from "./realtime/socket.js";
import { logger } from "./services/logger.js";

async function start() {
  const env = loadEnv();
  const db = await createDatabase(env);
  const engine = createPlayforgeEngine();
  const { app } = await createPlayforgeApp(db, env, engine);

  const server = http.createServer(app);
  attachSocketServer(server, engine, db, env);

  server.listen(env.PORT, () => {
    logger.info("PLAYFORGE API listening", {
      port: env.PORT,
      driver: db.driver,
      games: engine.registry.count(),
      plugins: engine.plugins.listPlugins().length,
      env: env.NODE_ENV,
    });
  });

  const shutdown = async () => {
    logger.info("Shutting down PLAYFORGE API...");
    server.close();
    await db.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  logger.error("Fatal startup failure", { message: err?.message, stack: err?.stack });
  process.exit(1);
});
