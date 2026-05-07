import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { z, ZodError } from "zod";
import type { RoleCapabilities } from "../../shared/types";
import { currentAdmin, requireAdmin } from "../lib/auth";
import { createAdminUser, listAdminUsers, roleCapabilities, updateAdminUser } from "../lib/users";

const permissionSchema = z
  .object({
    canRead: z.boolean().optional(),
    canApproveApplication: z.boolean().optional(),
    canRequestInterview: z.boolean().optional(),
    canApproveInterview: z.boolean().optional(),
    canCompleteOnboarding: z.boolean().optional(),
    canReject: z.boolean().optional(),
    canDelete: z.boolean().optional(),
    canManageUsers: z.boolean().optional()
  })
  .default({});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(120),
  role: z.enum(["manager", "employee"]),
  permissions: permissionSchema
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  password: z.string().min(8).max(120).optional().or(z.literal("")),
  role: z.enum(["manager", "employee"]).optional(),
  permissions: permissionSchema.optional()
});

export const usersRouter = Router();

function requireUserManager(request: Request, response: Response, next: NextFunction) {
  requireAdmin(request, response, () => {
    const user = currentAdmin(response);

    if (!roleCapabilities(user).canManageUsers) {
      response.status(403).json({ message: "Only users with user-management permission can manage users." });
      return;
    }

    next();
  });
}

function validationResponse(error: unknown) {
  if (error instanceof ZodError) {
    return {
      message: "Validation failed",
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    };
  }

  return {
    message: error instanceof Error ? error.message : "Unexpected server error"
  };
}

usersRouter.get("/", requireUserManager, async (_request, response, next) => {
  try {
    response.json({ users: await listAdminUsers() });
  } catch (error) {
    next(error);
  }
});

usersRouter.post("/", requireUserManager, async (request, response) => {
  try {
    const payload = createUserSchema.parse(request.body);
    const user = await createAdminUser({
      ...payload,
      permissions: payload.permissions as Partial<RoleCapabilities>
    });
    response.status(201).json({ user });
  } catch (error) {
    response.status(error instanceof ZodError ? 400 : 409).json(validationResponse(error));
  }
});

usersRouter.patch("/:id", requireUserManager, async (request, response) => {
  try {
    const payload = updateUserSchema.parse(request.body);
    const user = await updateAdminUser(request.params.id, {
      name: payload.name,
      role: payload.role,
      password: payload.password || undefined,
      permissions: payload.permissions as Partial<RoleCapabilities> | undefined
    });

    if (!user) {
      response.status(404).json({ message: "User not found" });
      return;
    }

    response.json({ user });
  } catch (error) {
    response.status(error instanceof ZodError ? 400 : 409).json(validationResponse(error));
  }
});
