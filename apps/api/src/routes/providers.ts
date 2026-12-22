import express from "express";
import type { AppEnv } from "../config/env.js";
import type { DatabaseRepositories } from "../db/types.js";
import { ProviderVerificationService } from "../services/providerHealth.js";

function pstr(req: express.Request, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

export function createProviderHealthRouter(env: AppEnv, db: DatabaseRepositories): express.Router {
  const router = express.Router();
  const service = new ProviderVerificationService(env, db);

  router.get("/providers/verify", async (req, res, next) => {
    try {
      const skipExternal = req.query.offline === "1";
      const providers = await service.verifyAll(skipExternal);
      res.json({
        checkedAt: new Date().toISOString(),
        summary: {
          total: providers.length,
          connected: providers.filter((p) => p.status === "connected").length,
          localActive: providers.filter((p) => p.status === "local-active").length,
          unconfigured: providers.filter((p) => p.status === "unconfigured").length,
          issues: providers.filter((p) => p.status === "auth_failed" || p.status === "network_error").length,
        },
        providers,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/providers/verify/:id", async (req, res, next) => {
    try {
      const result = await service.verifyOne(pstr(req, "id"));
      res.json({ provider: result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
