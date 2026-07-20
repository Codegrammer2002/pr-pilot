import { fetchPullRequestFiles, GitHubFilesFetchError, parsePrUrl, PrUrlParseError } from "@pr-pilot/github";
import { reviewChangedFiles } from "@pr-pilot/reviewer";
import type { ImportPrResponse } from "@pr-pilot/shared";
import { cors } from "hono/cors";
import { Hono } from "hono";
import { z } from "zod";

type Bindings = {
  GITHUB_TOKEN?: string;
  ALLOWED_ORIGIN?: string;
};

const importPrSchema = z.object({
  url: z.string().url()
});

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  "*",
  cors({
    origin: (origin, c) => {
      const allowedOrigins = (c.env.ALLOWED_ORIGIN ?? "")
        .split(",")
        .map((allowedOrigin: string) => allowedOrigin.trim())
        .filter(Boolean);

      if (!origin) {
        return allowedOrigins[0] ?? "*";
      }

      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return origin;
      }

      if (new URL(origin).hostname.endsWith(".vercel.app")) {
        return origin;
      }

      if (new URL(origin).hostname.endsWith(".workers.dev")) {
        return origin;
      }

      return allowedOrigins[0] ?? origin;
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"]
  })
);

app.get("/health", (c) => {
  return c.json({
    ok: true,
    service: "pr-pilot-api"
  });
});

app.get("/", (c) => {
  return c.json({
    ok: true,
    service: "pr-pilot-api",
    message: "PR Pilot API is running.",
    endpoints: {
      health: "GET /health",
      importPr: "POST /import-pr"
    }
  });
});

app.post("/import-pr", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsedBody = importPrSchema.safeParse(body);

  if (!parsedBody.success) {
    return c.json({ error: "URL must be a valid GitHub pull request URL." }, 400);
  }

  try {
    const pr = parsePrUrl(parsedBody.data.url);
    const files = await fetchPullRequestFiles({
      ...pr,
      token: c.env.GITHUB_TOKEN
    });
    const stats = {
      filesChanged: files.length,
      additions: files.reduce((sum, file) => sum + file.additions, 0),
      deletions: files.reduce((sum, file) => sum + file.deletions, 0),
      totalChanges: files.reduce((sum, file) => sum + file.changes, 0)
    };
    const response: ImportPrResponse = {
      ...pr,
      stats,
      files,
      review: reviewChangedFiles(files)
    };

    return c.json(response);
  } catch (error) {
    if (error instanceof PrUrlParseError) {
      return c.json({ error: error.message }, 400);
    }

    if (error instanceof GitHubFilesFetchError) {
      return c.json({ error: error.message }, 502);
    }

    console.error(error);
    return c.json({ error: "Failed to fetch pull request files from GitHub." }, 502);
  }
});

export default app;
