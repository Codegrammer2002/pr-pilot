import { fetchPullRequestFiles, parsePrUrl } from "@pr-pilot/github";
import { generateReviewWithAI, reviewChangedFiles } from "@pr-pilot/reviewer";
import type { GitHubChangedFile, ImportPrResponse } from "@pr-pilot/shared";

type FetchFiles = (input: Parameters<typeof fetchPullRequestFiles>[0]) => Promise<GitHubChangedFile[]>;

export type ReviewPullRequestInput = {
  url: string;
  githubToken?: string;
  openAiApiKey?: string;
  openAiModel?: string;
  fetchFiles?: FetchFiles;
  aiFetch?: typeof fetch;
  logger?: Pick<Console, "warn">;
};

export async function reviewPullRequest(input: ReviewPullRequestInput): Promise<ImportPrResponse> {
  const pr = parsePrUrl(input.url);
  const files = await (input.fetchFiles ?? fetchPullRequestFiles)({
    ...pr,
    token: input.githubToken
  });
  const stats = {
    filesChanged: files.length,
    additions: files.reduce((sum, file) => sum + file.additions, 0),
    deletions: files.reduce((sum, file) => sum + file.deletions, 0),
    totalChanges: files.reduce((sum, file) => sum + file.changes, 0)
  };
  const deterministicReview = reviewChangedFiles(files);
  let review = deterministicReview;

  if (input.openAiApiKey?.trim()) {
    try {
      review = await generateReviewWithAI({
        apiKey: input.openAiApiKey,
        model: input.openAiModel,
        changedFiles: files,
        deterministicReview,
        fetcher: input.aiFetch
      });
    } catch (error) {
      (input.logger ?? console).warn("AI review failed; falling back to deterministic review.", error);
    }
  }

  return {
    ...pr,
    stats,
    files,
    review
  };
}
