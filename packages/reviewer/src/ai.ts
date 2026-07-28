import type { GitHubChangedFile, PRReviewResult, ReviewFinding, SuggestedTest } from "@pr-pilot/shared";

const DEFAULT_OPENAI_MODEL = "gpt-5-mini";
const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const MAX_FILES = 20;
const MAX_PATCH_CHARS = 2400;
const MAX_TOTAL_PATCH_CHARS = 24000;

export type AiReviewPrompt = {
  system: string;
  user: string;
  truncatedFiles: string[];
};

export type GenerateReviewWithAIInput = {
  apiKey: string;
  changedFiles: GitHubChangedFile[];
  deterministicReview: PRReviewResult;
  model?: string;
  fetcher?: typeof fetch;
  endpoint?: string;
};

type OpenAiResponse = {
  output_text?: string;
  output?: Array<{
    content?: Array<{
      text?: string;
    }>;
  }>;
};

export async function generateReviewWithAI(input: GenerateReviewWithAIInput): Promise<PRReviewResult> {
  const prompt = buildAiReviewPrompt(input);
  const fetcher = input.fetcher ?? fetch;
  const response = await fetcher(input.endpoint ?? OPENAI_RESPONSES_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: input.model ?? DEFAULT_OPENAI_MODEL,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: prompt.system
            }
          ]
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: prompt.user
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "pr_review_result",
          strict: true,
          schema: prReviewResultSchema
        }
      }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI review request failed with status ${response.status}.`);
  }

  const body = (await response.json()) as OpenAiResponse;
  const text = extractResponseText(body);

  return parseAiReviewResponse(text);
}

export function buildAiReviewPrompt(input: {
  changedFiles: GitHubChangedFile[];
  deterministicReview: PRReviewResult;
}): AiReviewPrompt {
  const selectedFiles = input.changedFiles.slice(0, MAX_FILES);
  const omittedFileCount = Math.max(input.changedFiles.length - selectedFiles.length, 0);
  const truncatedFiles: string[] = [];
  let remainingPatchBudget = MAX_TOTAL_PATCH_CHARS;

  const files = selectedFiles.map((file) => {
    const patch = file.patch ?? "";
    const patchBudget = Math.max(Math.min(MAX_PATCH_CHARS, remainingPatchBudget), 0);
    const patchSnippet = patch.length > 0 ? patch.slice(0, patchBudget) : null;
    const wasTruncated = patch.length > patchBudget;

    remainingPatchBudget = Math.max(remainingPatchBudget - (patchSnippet?.length ?? 0), 0);

    if (wasTruncated) {
      truncatedFiles.push(file.filename);
    }

    return {
      filename: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      changes: file.changes,
      patchSnippet,
      patchWasMissing: !file.patch,
      patchWasTruncated: wasTruncated
    };
  });

  return {
    system: [
      "You are PR Pilot, an expert AI pull request review agent.",
      "Review only the supplied pull request diff context.",
      "Focus on bugs, regressions, missing tests, security/auth risks, data/model/API contract risks, and deployment/config risks.",
      "Return concise, actionable JSON that matches the required schema.",
      "Do not invent files, code, or behavior that is not supported by the supplied diff."
    ].join(" "),
    user: JSON.stringify(
      {
        instructions: {
          responseShape: "Return a PRReviewResult JSON object.",
          riskScore: "0-100 integer. Keep deterministic risk as a baseline unless the diff reveals stronger evidence.",
          riskLevel: "low for 0-29, medium for 30-69, high for 70-100.",
          findings: "Prioritize concrete issues. Use an empty array when no actionable issue is visible.",
          suggestedTests: "Suggest tests for changed behavior, not generic project advice.",
          draftComment: "A ready-to-paste GitHub review comment with key findings and next steps."
        },
        deterministicReview: input.deterministicReview,
        contextLimits: {
          maxFilesIncluded: MAX_FILES,
          maxPatchCharsPerFile: MAX_PATCH_CHARS,
          maxTotalPatchChars: MAX_TOTAL_PATCH_CHARS,
          omittedFileCount,
          truncatedFiles
        },
        changedFiles: files
      },
      null,
      2
    ),
    truncatedFiles
  };
}

export function parseAiReviewResponse(text: string): PRReviewResult {
  const parsed = JSON.parse(text) as unknown;

  if (!isPrReviewResult(parsed)) {
    throw new Error("AI review response did not match PRReviewResult.");
  }

  return {
    ...parsed,
    findings: parsed.findings.map((finding) => ({
      ...finding,
      filePath: finding.filePath ?? undefined
    }))
  };
}

function extractResponseText(body: OpenAiResponse) {
  if (typeof body.output_text === "string" && body.output_text.trim().length > 0) {
    return body.output_text;
  }

  const text = body.output
    ?.flatMap((item) => item.content ?? [])
    .map((content) => content.text)
    .find((contentText): contentText is string => Boolean(contentText?.trim()));

  if (!text) {
    throw new Error("OpenAI response did not contain review text.");
  }

  return text;
}

function isPrReviewResult(value: unknown): value is PRReviewResult {
  if (!isRecord(value)) return false;

  return (
    isValidRiskScore(value.riskScore) &&
    isRiskLevel(value.riskLevel) &&
    typeof value.summary === "string" &&
    Array.isArray(value.findings) &&
    value.findings.every(isReviewFinding) &&
    Array.isArray(value.suggestedTests) &&
    value.suggestedTests.every(isSuggestedTest) &&
    typeof value.draftComment === "string"
  );
}

function isReviewFinding(value: unknown): value is ReviewFinding {
  if (!isRecord(value)) return false;

  return (
    isSeverity(value.severity) &&
    isFindingCategory(value.category) &&
    (value.filePath === undefined || value.filePath === null || typeof value.filePath === "string") &&
    typeof value.message === "string" &&
    typeof value.suggestedFix === "string"
  );
}

function isSuggestedTest(value: unknown): value is SuggestedTest {
  if (!isRecord(value)) return false;

  return (
    typeof value.filePath === "string" &&
    isTestType(value.testType) &&
    typeof value.description === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidRiskScore(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

function isRiskLevel(value: unknown): value is PRReviewResult["riskLevel"] {
  return value === "low" || value === "medium" || value === "high";
}

function isSeverity(value: unknown): value is ReviewFinding["severity"] {
  return value === "low" || value === "medium" || value === "high";
}

function isFindingCategory(value: unknown): value is ReviewFinding["category"] {
  return (
    value === "auth" ||
    value === "database" ||
    value === "api" ||
    value === "testing" ||
    value === "config" ||
    value === "ci" ||
    value === "size" ||
    value === "dependency" ||
    value === "docs"
  );
}

function isTestType(value: unknown): value is SuggestedTest["testType"] {
  return (
    value === "unit" ||
    value === "integration" ||
    value === "e2e" ||
    value === "contract" ||
    value === "migration"
  );
}

const prReviewResultSchema = {
  type: "object",
  additionalProperties: false,
  required: ["riskScore", "riskLevel", "summary", "findings", "suggestedTests", "draftComment"],
  properties: {
    riskScore: {
      type: "integer",
      minimum: 0,
      maximum: 100
    },
    riskLevel: {
      type: "string",
      enum: ["low", "medium", "high"]
    },
    summary: {
      type: "string"
    },
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["severity", "category", "filePath", "message", "suggestedFix"],
        properties: {
          severity: {
            type: "string",
            enum: ["low", "medium", "high"]
          },
          category: {
            type: "string",
            enum: ["auth", "database", "api", "testing", "config", "ci", "size", "dependency", "docs"]
          },
          filePath: {
            type: ["string", "null"]
          },
          message: {
            type: "string"
          },
          suggestedFix: {
            type: "string"
          }
        }
      }
    },
    suggestedTests: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["filePath", "testType", "description"],
        properties: {
          filePath: {
            type: "string"
          },
          testType: {
            type: "string",
            enum: ["unit", "integration", "e2e", "contract", "migration"]
          },
          description: {
            type: "string"
          }
        }
      }
    },
    draftComment: {
      type: "string"
    }
  }
};
