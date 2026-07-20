"use client";

import type { ImportPrResponse, ReviewFinding } from "@pr-pilot/shared";
import { useMemo, useState } from "react";

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://pr-pilot-api.pr-pilot-parvbhardwaj.workers.dev";

export default function Home() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<ImportPrResponse | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function analyzePullRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${apiBaseUrl}/import-pr`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ url })
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to analyze this pull request.");
        return;
      }

      setResult(data as ImportPrResponse);
    } catch {
      setError(`Unable to reach the PR Pilot API at ${apiBaseUrl}. Check the API deployment and CORS settings.`);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-slate-950">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">
            PR Pilot
          </p>
          <h1 className="text-4xl font-semibold tracking-normal text-slate-950 sm:text-5xl">
            Pull request risk reviewer
          </h1>
          <p className="max-w-2xl text-base leading-7 text-slate-600">
            AI-ready pull request risk reviewer
          </p>
        </header>

        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <form className="flex flex-col gap-3 md:flex-row" onSubmit={analyzePullRequest}>
            <label className="sr-only" htmlFor="pr-url">
              GitHub pull request URL
            </label>
            <input
              id="pr-url"
              className="min-h-12 flex-1 rounded-md border border-slate-300 px-4 text-base outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://github.com/vercel/next.js/pull/12345"
              type="url"
              value={url}
            />
            <button
              className="min-h-12 rounded-md bg-slate-950 px-5 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              disabled={isLoading || url.trim().length === 0}
              type="submit"
            >
              {isLoading ? "Analyzing..." : "Analyze PR"}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}
        </section>

        {result ? <ReviewResult result={result} /> : null}
      </div>
    </main>
  );
}

function ReviewResult({ result }: { result: ImportPrResponse }) {
  const stats = [
    ["Files changed", result.stats.filesChanged],
    ["Additions", result.stats.additions],
    ["Deletions", result.stats.deletions],
    ["Total changes", result.stats.totalChanges]
  ];
  const riskClasses = useMemo(() => getRiskClasses(result.review.riskLevel), [result.review.riskLevel]);

  return (
    <section className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Pull request</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-950">
            {result.owner}/{result.repo}#{result.pullNumber}
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">{result.review.summary}</p>
        </div>

        <div className={`rounded-lg border p-5 shadow-sm ${riskClasses.panel}`}>
          <p className="text-sm font-medium">Risk Score</p>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-4xl font-semibold">{result.review.riskScore}</span>
            <span className="pb-1 text-base">/100</span>
          </div>
          <p className="mt-3 text-sm font-semibold">Risk Level: {capitalize(result.review.riskLevel)}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>

      <ChangedFilesTable result={result} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Findings findings={result.review.findings} />
        <SuggestedTests result={result} />
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-950">Draft review comment</h3>
        <textarea
          className="mt-4 min-h-72 w-full resize-y rounded-md border border-slate-300 bg-slate-50 p-4 font-mono text-sm leading-6 text-slate-800"
          readOnly
          value={result.review.draftComment}
        />
      </section>
    </section>
  );
}

function ChangedFilesTable({ result }: { result: ImportPrResponse }) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-950">Changed files</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold">File</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold">Additions</th>
              <th className="px-5 py-3 font-semibold">Deletions</th>
              <th className="px-5 py-3 font-semibold">Changes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.files.map((file) => (
              <tr key={file.filename}>
                <td className="max-w-md px-5 py-3 font-mono text-xs text-slate-800">{file.filename}</td>
                <td className="px-5 py-3 text-slate-700">{file.status}</td>
                <td className="px-5 py-3 text-emerald-700">+{file.additions}</td>
                <td className="px-5 py-3 text-red-700">-{file.deletions}</td>
                <td className="px-5 py-3 text-slate-700">{file.changes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Findings({ findings }: { findings: ReviewFinding[] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-slate-950">Findings</h3>
      <div className="mt-4 grid gap-3">
        {findings.length === 0 ? (
          <p className="text-sm text-slate-600">No deterministic risk findings were detected.</p>
        ) : (
          findings.map((finding, index) => (
            <article key={`${finding.category}-${index}`} className="rounded-md border border-slate-200 p-4">
              <div className="flex flex-wrap gap-2">
                <Badge>{finding.severity}</Badge>
                <Badge>{finding.category}</Badge>
              </div>
              {finding.filePath ? (
                <p className="mt-3 break-all font-mono text-xs text-slate-500">{finding.filePath}</p>
              ) : null}
              <p className="mt-3 text-sm font-medium text-slate-900">{finding.message}</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">{finding.suggestedFix}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function SuggestedTests({ result }: { result: ImportPrResponse }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-slate-950">Suggested tests</h3>
      <div className="mt-4 grid gap-3">
        {result.review.suggestedTests.length === 0 ? (
          <p className="text-sm text-slate-600">No specific missing-test suggestions were triggered.</p>
        ) : (
          result.review.suggestedTests.map((test, index) => (
            <article key={`${test.filePath}-${index}`} className="rounded-md border border-slate-200 p-4">
              <div className="flex flex-wrap gap-2">
                <Badge>{test.testType}</Badge>
              </div>
              <p className="mt-3 break-all font-mono text-xs text-slate-500">{test.filePath}</p>
              <p className="mt-3 text-sm leading-6 text-slate-700">{test.description}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold uppercase text-slate-600">
      {children}
    </span>
  );
}

function getRiskClasses(level: ImportPrResponse["review"]["riskLevel"]) {
  if (level === "high") {
    return { panel: "border-red-200 bg-red-50 text-red-900" };
  }

  if (level === "medium") {
    return { panel: "border-amber-200 bg-amber-50 text-amber-900" };
  }

  return { panel: "border-emerald-200 bg-emerald-50 text-emerald-900" };
}

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
