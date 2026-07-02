import type { GitHubChangedFile, PRReviewResult, ReviewFinding, SuggestedTest } from "@pr-pilot/shared";

export function createSummary(riskLevel: PRReviewResult["riskLevel"]) {
  if (riskLevel === "high") {
    return "This PR appears high-risk because it changes sensitive areas without enough test coverage.";
  }

  if (riskLevel === "medium") {
    return "This PR has moderate risk due to changes in API, config, dependency, or large files.";
  }

  return "This PR appears low-risk based on the changed files and current rules.";
}

export function createDraftComment(input: {
  riskScore: number;
  riskLevel: PRReviewResult["riskLevel"];
  findings: ReviewFinding[];
}) {
  const heading = [
    "PR Pilot Review",
    "",
    `Risk level: ${capitalize(input.riskLevel)}`,
    `Risk score: ${input.riskScore}/100`
  ];

  if (input.findings.length === 0) {
    return [
      ...heading,
      "",
      "Key findings:",
      "- No deterministic risk findings were detected.",
      "",
      "Suggested next steps:",
      "- Review the changed behavior and merge when project checks pass."
    ].join("\n");
  }

  return [
    ...heading,
    "",
    "Key findings:",
    ...input.findings.map((finding) => `- ${finding.message}`),
    "",
    "Suggested next steps:",
    ...input.findings.map((finding) => `- ${finding.suggestedFix}`)
  ].join("\n");
}

export async function generateReviewWithAI(input: {
  changedFiles: GitHubChangedFile[];
  findings: ReviewFinding[];
  suggestedTests: SuggestedTest[];
}): Promise<{
  summary: string;
  draftComment: string;
}> {
  const riskScore = Math.min(
    input.findings.reduce((sum, finding) => {
      if (finding.severity === "high") return sum + 35;
      if (finding.severity === "medium") return sum + 20;
      return sum + 10;
    }, 0),
    100
  );
  const riskLevel = riskScore >= 70 ? "high" : riskScore >= 30 ? "medium" : "low";

  return {
    summary: createSummary(riskLevel),
    draftComment: createDraftComment({ riskScore, riskLevel, findings: input.findings })
  };
}

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
