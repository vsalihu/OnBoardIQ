import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { AdminUser } from "../../shared/types";

const sessions = new Map<string, AdminUser>();

export function createSession(user: AdminUser) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, user);
  return token;
}

export function getSessionUser(request: Request): AdminUser | undefined {
  const header = request.header("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  return sessions.get(token);
}

export function requireAdmin(request: Request, response: Response, next: NextFunction) {
  const user = getSessionUser(request);

  if (!user) {
    response.status(401).json({ message: "Admin authentication required." });
    return;
  }

  response.locals.user = user;
  next();
}

export function currentAdmin(response: Response): AdminUser {
  return response.locals.user as AdminUser;
}
