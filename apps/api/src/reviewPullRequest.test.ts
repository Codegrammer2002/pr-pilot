import type { GitHubChangedFile, PRReviewResult } from "@pr-pilot/shared";
import { describe, expect, it } from "vitest";
import { reviewPullRequest } from "./reviewPullRequest";

const changedFiles: GitHubChangedFile[] = [
  {
    filename: "src/api/users.ts",
    status: "modified",
    additions: 120,
    deletions: 5,
    changes: 125,
    patch: "@@ changed api handler"
  }
];

const aiReview: PRReviewResult = {
  riskScore: 72,
  riskLevel: "high",
  summary: "AI review summary",
  findings: [
    {
      severity: "high",
      category: "api",
      filePath: "src/api/users.ts",
      message: "The endpoint may now return a breaking response.",
      suggestedFix: "Add a contract test and preserve the old field."
    }
  ],
  suggestedTests: [
    {
      filePath: "src/api/users.ts",
      testType: "contract",
      description: "Verify the response contract for existing clients."
    }
  ],
  draftComment: "AI draft comment"
};

describe("reviewPullRequest", () => {
  it("returns deterministic review when OPENAI_API_KEY is missing", async () => {
    const result = await reviewPullRequest({
      url: "https://github.com/acme/app/pull/12",
      fetchFiles: async () => changedFiles
    });

    expect(result.owner).toBe("acme");
    expect(result.repo).toBe("app");
    expect(result.pullNumber).toBe(12);
    expect(result.review.summary).not.toBe(aiReview.summary);
    expect(result.review.findings.map((finding) => finding.category)).toContain("api");
  });

  it("uses AI review when OPENAI_API_KEY is present", async () => {
    const aiFetch = async () =>
      new Response(JSON.stringify({ output_text: JSON.stringify(aiReview) }), {
        status: 200
      });

    const result = await reviewPullRequest({
      url: "https://github.com/acme/app/pull/12",
      openAiApiKey: "test-key",
      fetchFiles: async () => changedFiles,
      aiFetch: aiFetch as typeof fetch
    });

    expect(result.review).toEqual(aiReview);
  });

  it("falls back to deterministic review when AI returns invalid JSON", async () => {
    const aiFetch = async () =>
      new Response(JSON.stringify({ output_text: "{\"summary\":\"invalid\"}" }), {
        status: 200
      });

    const result = await reviewPullRequest({
      url: "https://github.com/acme/app/pull/12",
      openAiApiKey: "test-key",
      fetchFiles: async () => changedFiles,
      aiFetch: aiFetch as typeof fetch,
      logger: { warn: () => undefined }
    });

    expect(result.review.summary).not.toBe("invalid");
    expect(result.review.riskScore).toBeGreaterThan(0);
  });
});
