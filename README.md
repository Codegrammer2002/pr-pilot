# PR Pilot

PR Pilot is a full-stack pull request risk reviewer. It lets a developer paste a public GitHub PR URL and receive a risk score, findings, suggested tests, and a draft review comment.

## MVP Features

- Parse GitHub PR URLs
- Fetch changed files from GitHub
- Analyze changed files with deterministic rules
- Generate risk score
- Suggest missing tests
- Generate draft review comment
- Display results in a Next.js dashboard

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Cloudflare Workers
- Hono
- Zod

## Running Locally

Install dependencies:

```bash
pnpm install
```

Start the Worker API:

```bash
pnpm dev:api
```

Start the frontend in another terminal:

```bash
pnpm dev:web
```

Open `http://localhost:3000`, paste a public GitHub pull request URL, and click **Analyze PR**.

The frontend calls the API at `http://localhost:8787` by default. To use a different API URL, set `NEXT_PUBLIC_API_BASE_URL` before starting the web app.

## Deployed API

The MVP Worker API is deployed on Cloudflare Workers:

```text
https://pr-pilot-api.pr-pilot-parvbhardwaj.workers.dev
```

Health check:

```bash
curl https://pr-pilot-api.pr-pilot-parvbhardwaj.workers.dev/health
```

For public repositories, no GitHub token is required. To raise GitHub API rate limits, set a Worker secret named `GITHUB_TOKEN`:

```bash
pnpm --filter @pr-pilot/api wrangler secret put GITHUB_TOKEN
```

## Useful Commands

```bash
pnpm test
pnpm build
pnpm dev
```

## Future Roadmap

- GitHub App integration
- Webhooks
- D1 persistence
- R2 diff storage
- Queue-based background reviews
- AI-generated review summaries
- Human approval before posting GitHub comments
