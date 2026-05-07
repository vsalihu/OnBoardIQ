import { Router } from "express";
import { createSession } from "../lib/auth";
import { authenticateAdmin, roleCapabilities } from "../lib/users";

export const authRouter = Router();

authRouter.post("/login", async (request, response, next) => {
  const { email, password } = request.body as { email?: string; password?: string };

  try {
    const user = await authenticateAdmin(email || "", password || "");

    if (!user) {
      response.status(401).json({ message: "Invalid admin credentials." });
      return;
    }

    response.json({
      token: createSession(user),
      user,
      capabilities: roleCapabilities(user)
    });
  } catch (error) {
    next(error);
  }
});
