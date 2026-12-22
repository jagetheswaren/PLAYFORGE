import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@playforge/shared";
import type { DatabaseRepositories, ProfileRecord, UserRecord } from "../db/types.js";

export const SESSION_COOKIE_NAME = "pf_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  displayName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionTokenHash?: string;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function createSessionExpiry(): string {
  return new Date(Date.now() + SESSION_TTL_MS).toISOString();
}

export function extractTokenFromRequest(req: Request): string | undefined {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.length > 0) return cookieToken;
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export function buildAuthUser(user: UserRecord, profile: ProfileRecord | null): AuthUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    displayName: profile?.displayName ?? user.username,
  };
}

export async function resolveAuthUser(
  db: DatabaseRepositories,
  secret: string,
  token?: string
): Promise<{ user: AuthUser; tokenHash: string } | null> {
  if (!token) return null;
  const tokenHash = hashToken(token, secret);
  const session = await db.findAuthSession(tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    await db.deleteAuthSession(tokenHash);
    return null;
  }
  const user = await db.findUserById(session.userId);
  if (!user) return null;
  const profile = await db.getProfile(user.id);
  return { user: buildAuthUser(user, profile), tokenHash };
}

export function attachAuth(db: DatabaseRepositories, secret: string) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const token = extractTokenFromRequest(req);
      const resolved = await resolveAuthUser(db, secret, token);
      if (resolved) {
        req.user = resolved.user;
        req.sessionTokenHash = resolved.tokenHash;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Insufficient permissions for this action." });
      return;
    }
    next();
  };
}
