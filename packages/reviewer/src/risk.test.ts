import { describe, expect, it } from "vitest";
import { reviewChangedFiles } from "./risk";

describe("reviewChangedFiles", () => {
  it("flags auth changes without tests as high risk", () => {
    const result = reviewChangedFiles([
      {
        filename: "src/middleware/auth.ts",
        status: "modified",
        additions: 80,
        deletions: 20,
        changes: 100
      }
    ]);

    expect(result.riskScore).toBe(35);
    expect(result.riskLevel).toBe("medium");
    expect(result.findings[0]).toMatchObject({
      severity: "high",
      category: "auth"
    });
    expect(result.suggestedTests[0]?.testType).toBe("unit");
  });

  it("adds size and no-test findings for large PRs", () => {
    const result = reviewChangedFiles([
      {
        filename: "src/components/dashboard.tsx",
        status: "modified",
        additions: 710,
        deletions: 1,
        changes: 711
      }
    ]);

    expect(result.riskScore).toBe(40);
    expect(result.findings.map((finding) => finding.category)).toEqual(["size", "testing"]);
  });

  it("keeps low risk when no rules match", () => {
    const result = reviewChangedFiles([
      {
        filename: "README.md",
        status: "modified",
        additions: 5,
        deletions: 1,
        changes: 6
      }
    ]);

    expect(result.riskScore).toBe(0);
    expect(result.riskLevel).toBe("low");
    expect(result.findings).toHaveLength(0);
  });
});
