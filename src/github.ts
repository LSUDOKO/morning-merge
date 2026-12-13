// Reads public repository activity from the GitHub REST API.
import { type Facts, type Raw, newsCount, shapeFacts } from "./facts.ts";

const API = "https://api.github.com";
const HOUR = 3_600_000;

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function gh(path: string): Promise<any> {
  // A token is optional: without one GitHub allows 60 requests an hour per address, with one 5,000.
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(API + path, {
    headers: {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "morning-merge",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (res.status === 404) throw new GitHubError(404, "GitHub has no public repository by that name.");
  if (res.status === 403 || res.status === 429) throw new GitHubError(429, "GitHub is rate-limiting the newsroom. Try again in a few minutes.");
  if (!res.ok) throw new GitHubError(502, `GitHub answered ${res.status}.`);
  return res.json();
}

/** Optional sections must not stop the presses: a failed call reads as "nothing to report". */
const optional = <T>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);

export async function fetchRepo(owner: string, repo: string): Promise<any> {
  return gh(`/repos/${owner}/${repo}`);
}

async function fetchRaw(owner: string, repo: string, since: Date, repoData?: any): Promise<Raw> {
  const base = `/repos/${owner}/${repo}`;
  const sinceIso = since.toISOString();
  const [repoInfo, closedPulls, openPulls, issues, commits, runs, releases] = await Promise.all([
    repoData ?? gh(base),
    gh(`${base}/pulls?state=closed&sort=updated&direction=desc&per_page=50`),
    optional(gh(`${base}/pulls?state=open&sort=created&direction=desc&per_page=60`), []),
    optional(gh(`${base}/issues?state=all&since=${sinceIso}&sort=updated&direction=desc&per_page=100`), []),
    optional(gh(`${base}/commits?since=${sinceIso}&per_page=100`), []),
    optional(gh(`${base}/actions/runs?created=${encodeURIComponent(">=" + sinceIso)}&per_page=100`).then((r) => r.workflow_runs ?? []), []),
    optional(gh(`${base}/releases?per_page=5`), []),
  ]);
  return { repo: repoInfo, closedPulls, openPulls, issues, commits, runs, releases };
}

/**
 * Gathers the facts for one edition. The window starts where the previous edition stopped;
 * a first edition covers 24 hours. On a quiet day it widens to a week and marks itself slow.
 */
export async function gatherFacts(owner: string, repo: string, now: Date, previousTo?: string, repoData?: any): Promise<Facts> {
  const week = new Date(now.getTime() - 7 * 24 * HOUR);
  const previous = previousTo ? new Date(previousTo) : null;
  const from = previous && previous > week ? previous : new Date(now.getTime() - 24 * HOUR);

  // One fetch covers the whole week; both windows are cut from it.
  const raw = await fetchRaw(owner, repo, week, repoData);
  let facts = shapeFacts(raw, from, now);
  if (newsCount(facts) < 3 && !previous) {
    facts = shapeFacts(raw, week, now);
    facts.window.slow = true;
  }

  // The lead story gets its size from the one endpoint that reports it.
  const lead = facts.merged[0];
  if (lead?.number) {
    const detail = await optional(gh(`/repos/${owner}/${repo}/pulls/${lead.number}`), null);
    if (detail) lead.size = { additions: detail.additions ?? 0, deletions: detail.deletions ?? 0, files: detail.changed_files ?? 0 };
  }
  return facts;
}
