import type { ImportPrResponse } from "@pr-pilot/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "./index";

const response: ImportPrResponse = {
  owner: "acme",
  repo: "app",
  pullNumber: 12,
  stats: {
    filesChanged: 0,
    additions: 0,
    deletions: 0,
    totalChanges: 0
  },
  files: [],
  review: {
    riskScore: 0,
    riskLevel: "low",
    summary: "Mock review",
    findings: [],
    suggestedTests: [],
    draftComment: "Mock comment"
  }
};

describe("POST /import-pr", () => {
  it("passes through missing OpenAI credentials for deterministic fallback", async () => {
    const app = createApp({
      reviewPullRequest: async (input) => {
        expect(input.openAiApiKey).toBeUndefined();
        return response;
      }
    });

    const result = await app.request(
      "/import-pr",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://github.com/acme/app/pull/12" })
      },
      { GITHUB_TOKEN: "github-token" }
    );

    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toMatchObject({ review: { summary: "Mock review" } });
  });

  it("passes OpenAI credentials to the review flow when configured", async () => {
    const app = createApp({
      reviewPullRequest: async (input) => {
        expect(input.openAiApiKey).toBe("openai-key");
        expect(input.openAiModel).toBe("gpt-5-mini");
        return response;
      }
    });

    const result = await app.request(
      "/import-pr",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://github.com/acme/app/pull/12" })
      },
      {
        OPENAI_API_KEY: "openai-key",
        OPENAI_MODEL: "gpt-5-mini"
      }
    );

    expect(result.status).toBe(200);
  });
});
