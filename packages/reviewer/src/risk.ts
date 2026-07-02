import type {
  GitHubChangedFile,
  PRReviewResult,
  ReviewFinding,
  SuggestedTest
} from "@pr-pilot/shared";
import { createDraftComment, createSummary } from "./summary";

const authTerms = ["auth", "login", "session", "jwt", "token", "permission", "rbac", "middleware"];
const databaseTerms = ["migration", "schema", "prisma", "drizzle", "sql"];
const apiTerms = ["api", "route", "controller", "handler", "endpoint", "server"];
const configTerms = [
  "package.json",
  "pnpm-lock.yaml",
  "package-lock.json",
  "yarn.lock",
  "wrangler",
  "docker",
  ".env",
  "config",
  ".github/workflows"
];

export function reviewChangedFiles(files: GitHubChangedFile[]): PRReviewResult {
  const findings: ReviewFinding[] = [];
  const suggestedTests: SuggestedTest[] = [];
  const totalChanges = files.reduce((sum, file) => sum + file.changes, 0);
  const hasTestsChanged = files.some((file) => isTestFile(file.filename));

  const authFile = findMatchingFile(files, authTerms);
  if (authFile && !hasTestsChanged) {
    findings.push({
      severity: "high",
      category: "auth",
      filePath: authFile.filename,
      message: "Authentication-related code changed without corresponding tests.",
      suggestedFix:
        "Add tests for missing, expired, malformed, and insufficient-permission tokens."
    });
    suggestedTests.push({
      filePath: authFile.filename,
      testType: "unit",
      description:
        "Test valid token, missing token, expired token, malformed token, and insufficient role cases."
    });
  }

  const databaseFile = findMatchingFile(files, databaseTerms);
  if (databaseFile && !hasTestsChanged) {
    findings.push({
      severity: "high",
      category: "database",
      filePath: databaseFile.filename,
      message: "Database-related code changed without corresponding tests.",
      suggestedFix: "Add migration validation tests and document rollback behavior."
    });
    suggestedTests.push({
      filePath: databaseFile.filename,
      testType: "migration",
      description: "Add migration validation tests and document rollback behavior."
    });
  }

  const apiFile = findMatchingFile(files, apiTerms);
  if (apiFile && !hasTestsChanged) {
    findings.push({
      severity: "medium",
      category: "api",
      filePath: apiFile.filename,
      message: "API-related code changed without corresponding tests.",
      suggestedFix: "Add integration or contract tests for the changed endpoint behavior."
    });
    suggestedTests.push({
      filePath: apiFile.filename,
      testType: "integration",
      description: "Add integration or contract tests for the changed endpoint behavior."
    });
  }

  const configFile = findMatchingFile(files, configTerms);
  if (configFile) {
    findings.push({
      severity: "medium",
      category: getConfigCategory(configFile.filename),
      filePath: configFile.filename,
      message: "Configuration, dependency, or CI files changed.",
      suggestedFix:
        "Verify environment compatibility, dependency changes, and CI behavior before merging."
    });
  }

  if (totalChanges > 700) {
    findings.push({
      severity: "medium",
      category: "size",
      message: "This pull request is large and may be difficult to review safely.",
      suggestedFix: "Consider splitting this PR into smaller reviewable changes."
    });
  }

  if (!hasTestsChanged && totalChanges > 100) {
    findings.push({
      severity: "medium",
      category: "testing",
      message: "No test or spec files changed in a pull request with more than 100 changed lines.",
      suggestedFix: "Add or update tests for the changed behavior."
    });
  }

  const riskScore = calculateRiskScore(findings);
  const riskLevel = getRiskLevel(riskScore);
  const summary = createSummary(riskLevel);

  return {
    riskScore,
    riskLevel,
    summary,
    findings,
    suggestedTests,
    draftComment: createDraftComment({ riskScore, riskLevel, findings })
  };
}

function findMatchingFile(files: GitHubChangedFile[], terms: string[]) {
  return files.find((file) => terms.some((term) => file.filename.toLowerCase().includes(term)));
}

function isTestFile(filename: string) {
  const normalized = filename.toLowerCase();
  return (
    normalized.includes(".test.") ||
    normalized.includes(".spec.") ||
    normalized.includes("__tests__") ||
    normalized.includes("/test/") ||
    normalized.includes("/tests/")
  );
}

function getConfigCategory(filename: string): ReviewFinding["category"] {
  const normalized = filename.toLowerCase();

  if (normalized.includes("package") || normalized.includes("lock")) {
    return "dependency";
  }

  if (normalized.includes(".github/workflows")) {
    return "ci";
  }

  return "config";
}

function calculateRiskScore(findings: ReviewFinding[]) {
  const score = findings.reduce((sum, finding) => {
    if (finding.severity === "high") return sum + 35;
    if (finding.severity === "medium") return sum + 20;
    return sum + 10;
  }, 0);

  return Math.min(score, 100);
}

function getRiskLevel(score: number): PRReviewResult["riskLevel"] {
  if (score >= 70) return "high";
  if (score >= 30) return "medium";
  return "low";
}
