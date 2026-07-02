# PR Pilot MVP Architecture

PR Pilot is a stateless monorepo MVP with a Next.js frontend, a Cloudflare Worker API, and small TypeScript packages for shared data contracts, GitHub integration, and deterministic review logic.

## Request Flow

1. The user submits a public GitHub pull request URL in `apps/web`.
2. The frontend sends `POST /import-pr` to the Worker API.
3. The API validates the request body with Zod.
4. `@pr-pilot/github` parses the PR URL and fetches changed files from GitHub's REST API.
5. The API calculates aggregate stats from the changed files.
6. `@pr-pilot/reviewer` applies deterministic risk rules, creates findings, suggests tests, and generates a draft comment.
7. The frontend renders the response in a dashboard.

## Packages

- `apps/web`: Next.js dashboard.
- `apps/api`: Cloudflare Worker API using Hono.
- `packages/shared`: API response and review types.
- `packages/github`: PR URL parser and GitHub changed-files fetcher.
- `packages/reviewer`: Risk rules, scoring, summary, draft comment, and AI-ready interface.

## Later Milestones

The MVP intentionally avoids GitHub App auth, webhooks, persistence, queues, deployment, billing, teams, and auto-commenting. Those become useful after the local end-to-end flow is stable.
