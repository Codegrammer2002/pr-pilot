import type { PRReviewResult, ReviewFinding } from "@pr-pilot/shared";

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

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
