import { describe, expect, it } from "vitest";
import { parsePrUrl } from "./parsePrUrl";

describe("parsePrUrl", () => {
  it("parses a GitHub pull request URL", () => {
    expect(parsePrUrl("https://github.com/vercel/next.js/pull/12345")).toEqual({
      owner: "vercel",
      repo: "next.js",
      pullNumber: 12345
    });
  });

  it("rejects non-GitHub URLs", () => {
    expect(() => parsePrUrl("https://example.com/owner/repo/pull/1")).toThrow(
      "URL must be a valid GitHub pull request URL."
    );
  });

  it("rejects non-PR GitHub URLs", () => {
    expect(() => parsePrUrl("https://github.com/vercel/next.js/issues/123")).toThrow(
      "URL must be a valid GitHub pull request URL."
    );
  });
});
