import "dotenv/config";
import cors from "cors";
import express from "express";
import path from "node:path";
import { applicationsRouter } from "./routes/applications";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { projectRoot, uploadDir } from "./lib/paths";

const app = express();
const port = Number(process.env.PORT || 4000);
const corsOrigin = process.env.CORS_ORIGIN || "http://127.0.0.1:5173";

app.use(
  cors({
    origin: corsOrigin,
    credentials: true
  })
);
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(uploadDir));

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    service: "onboardiq-api",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/auth", authRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/users", usersRouter);

const distDir = path.join(projectRoot, "dist");
app.use(express.static(distDir));
app.get("*", (_request, response) => {
  response.sendFile(path.join(distDir, "index.html"));
});

app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    _next: express.NextFunction
  ) => {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    response.status(500).json({ message });
  }
);

app.listen(port, "127.0.0.1", () => {
  console.log(`OnboardIQ API running on http://127.0.0.1:${port}`);
});
