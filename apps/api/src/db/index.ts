import type { AppEnv } from "../config/env.js";
import { logger } from "../services/logger.js";
import { MongoDatabase } from "./mongo.js";
import { SqliteDatabase } from "./sqlite.js";
import type { DatabaseRepositories } from "./types.js";

export * from "./types.js";
export { SqliteDatabase, MongoDatabase };

export async function createDatabase(env: AppEnv): Promise<DatabaseRepositories> {
  if (env.MONGODB_URI && env.MONGODB_URI.trim().length > 0) {
    logger.info("Initializing MongoDB production adapter");
    const mongo = new MongoDatabase(env.MONGODB_URI);
    await mongo.connect();
    return mongo;
  }
  logger.info("Initializing local node:sqlite persistence adapter", { path: env.SQLITE_PATH });
  return new SqliteDatabase(env.SQLITE_PATH);
}
