import { GitHubFilesFetchError, PrUrlParseError } from "@pr-pilot/github";
import { cors } from "hono/cors";
import { Hono } from "hono";
import { z } from "zod";
import { reviewPullRequest } from "./reviewPullRequest";

type Bindings = {
  GITHUB_TOKEN?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  ALLOWED_ORIGIN?: string;
};

const importPrSchema = z.object({
  url: z.string().url()
});

type AppDependencies = {
  reviewPullRequest?: typeof reviewPullRequest;
};

export function createApp(dependencies: AppDependencies = {}) {
  const app = new Hono<{ Bindings: Bindings }>();
  const runReview = dependencies.reviewPullRequest ?? reviewPullRequest;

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
      const response = await runReview({
        url: parsedBody.data.url,
        githubToken: c.env.GITHUB_TOKEN,
        openAiApiKey: c.env.OPENAI_API_KEY,
        openAiModel: c.env.OPENAI_MODEL
      });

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

  return app;
}

export default createApp();
