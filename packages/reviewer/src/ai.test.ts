import type { PRReviewResult } from "@pr-pilot/shared";
import { describe, expect, it } from "vitest";
import { buildAiReviewPrompt, generateReviewWithAI, parseAiReviewResponse } from "./ai";

const deterministicReview: PRReviewResult = {
  riskScore: 40,
  riskLevel: "medium",
  summary: "Deterministic summary",
  findings: [
    {
      severity: "medium",
      category: "testing",
      message: "No tests changed.",
      suggestedFix: "Add tests."
    }
  ],
  suggestedTests: [],
  draftComment: "Deterministic comment"
};

const aiReview: PRReviewResult = {
  riskScore: 65,
  riskLevel: "medium",
  summary: "AI found a contract risk.",
  findings: [
    {
      severity: "medium",
      category: "api",
      filePath: "src/api/users.ts",
      message: "Response shape changed without a compatibility check.",
      suggestedFix: "Add a contract test for the response."
    }
  ],
  suggestedTests: [
    {
      filePath: "src/api/users.ts",
      testType: "contract",
      description: "Verify old clients still receive the expected fields."
    }
  ],
  draftComment: "PR Pilot Review\n\nCheck the API contract."
};

describe("buildAiReviewPrompt", () => {
  it("includes missing-patch and truncation metadata", () => {
    const prompt = buildAiReviewPrompt({
      deterministicReview,
      changedFiles: [
        {
          filename: "src/api/users.ts",
          status: "modified",
          additions: 3000,
          deletions: 1,
          changes: 3001,
          patch: "a".repeat(3000)
        },
        {
          filename: "README.md",
          status: "modified",
          additions: 2,
          deletions: 0,
          changes: 2
        }
      ]
    });
    const userPrompt = JSON.parse(prompt.user);

    expect(prompt.truncatedFiles).toEqual(["src/api/users.ts"]);
    expect(userPrompt.changedFiles[0].patchSnippet).toHaveLength(2400);
    expect(userPrompt.changedFiles[0].patchWasTruncated).toBe(true);
    expect(userPrompt.changedFiles[1].patchWasMissing).toBe(true);
  });
});

describe("parseAiReviewResponse", () => {
  it("parses valid PRReviewResult JSON", () => {
    expect(parseAiReviewResponse(JSON.stringify(aiReview))).toEqual(aiReview);
  });

  it("throws for invalid JSON shape", () => {
    expect(() => parseAiReviewResponse(JSON.stringify({ summary: "missing required fields" }))).toThrow(
      "AI review response did not match PRReviewResult."
    );
  });
});

describe("generateReviewWithAI", () => {
  it("extracts structured output text from the OpenAI response", async () => {
    const fetcher = async () =>
      new Response(
        JSON.stringify({
          output: [
            {
              content: [
                {
                  text: JSON.stringify(aiReview)
                }
              ]
            }
          ]
        }),
        { status: 200 }
      );

    await expect(
      generateReviewWithAI({
        apiKey: "test-key",
        changedFiles: [],
        deterministicReview,
        fetcher: fetcher as typeof fetch
      })
    ).resolves.toEqual(aiReview);
  });
});
