export type ParsedPrUrl = {
  owner: string;
  repo: string;
  pullNumber: number;
};

export class PrUrlParseError extends Error {
  constructor(message = "URL must be a valid GitHub pull request URL.") {
    super(message);
    this.name = "PrUrlParseError";
  }
}

export function parsePrUrl(value: string): ParsedPrUrl {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new PrUrlParseError();
  }

  if (url.hostname !== "github.com") {
    throw new PrUrlParseError();
  }

  const [owner, repo, segment, pullNumberRaw] = url.pathname
    .split("/")
    .filter(Boolean);

  if (!owner || !repo || segment !== "pull" || !pullNumberRaw) {
    throw new PrUrlParseError();
  }

  const pullNumber = Number(pullNumberRaw);

  if (!Number.isInteger(pullNumber) || pullNumber < 1) {
    throw new PrUrlParseError();
  }

  return { owner, repo, pullNumber };
}
