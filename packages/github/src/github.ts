import type { GitHubChangedFile } from "@pr-pilot/shared";

type GitHubApiFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
};

export class GitHubFilesFetchError extends Error {
  constructor() {
    super("Failed to fetch pull request files from GitHub.");
    this.name = "GitHubFilesFetchError";
  }
}

export async function fetchPullRequestFiles(input: {
  owner: string;
  repo: string;
  pullNumber: number;
  token?: string;
  fetcher?: typeof fetch;
}): Promise<GitHubChangedFile[]> {
  const fetcher = input.fetcher ?? fetch;
  const endpoint = `https://api.github.com/repos/${input.owner}/${input.repo}/pulls/${input.pullNumber}/files`;
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "User-Agent": "pr-pilot"
  });

  if (input.token) {
    headers.set("Authorization", `Bearer ${input.token}`);
  }

  const response = await fetcher(endpoint, { headers });

  if (!response.ok) {
    console.error("GitHub files API failed", {
      status: response.status,
      statusText: response.statusText,
      body: await response.text()
    });
    throw new GitHubFilesFetchError();
  }

  const files = (await response.json()) as GitHubApiFile[];

  return files.map((file) => ({
    filename: file.filename,
    status: file.status,
    additions: file.additions,
    deletions: file.deletions,
    changes: file.changes,
    patch: file.patch
  }));
}
