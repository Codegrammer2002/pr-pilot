export type GitHubChangedFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
};

export type ReviewFinding = {
  severity: "low" | "medium" | "high";
  category:
    | "auth"
    | "database"
    | "api"
    | "testing"
    | "config"
    | "ci"
    | "size"
    | "dependency"
    | "docs";
  filePath?: string;
  message: string;
  suggestedFix: string;
};

export type SuggestedTest = {
  filePath: string;
  testType: "unit" | "integration" | "e2e" | "contract" | "migration";
  description: string;
};

export type PRReviewResult = {
  riskScore: number;
  riskLevel: "low" | "medium" | "high";
  summary: string;
  findings: ReviewFinding[];
  suggestedTests: SuggestedTest[];
  draftComment: string;
};

export type ImportPrResponse = {
  owner: string;
  repo: string;
  pullNumber: number;
  stats: {
    filesChanged: number;
    additions: number;
    deletions: number;
    totalChanges: number;
  };
  files: GitHubChangedFile[];
  review: PRReviewResult;
};
