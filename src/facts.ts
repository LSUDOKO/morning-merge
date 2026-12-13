// Pure shaping of raw GitHub API payloads into the facts an edition is written from.
// No network here: github.ts fetches, this file decides what is news.
import { clip, plain } from "./util.ts";

export interface Item {
  ref: string; // "pr:123", "issue:45", "commit:abc1234", "release:v1.2.0"
  number?: number;
  title: string;
  url: string;
  author: string;
  avatar: string;
  at: string;
  body?: string;
  labels?: string[];
  comments?: number;
  reactions?: number;
  firstTimer?: boolean;
  size?: { additions: number; deletions: number; files: number };
}

export interface RepoStats {
  owner: string;
  name: string;
  description: string;
  stars: number;
  forks: number;
  openIssues: number;
  language: string;
  avatar: string;
}

export interface Facts {
  repo: RepoStats;
  window: { from: string; to: string; hours: number; slow: boolean };
  deltas?: { stars: number; forks: number; openIssues: number } | null; // change since the previous edition
  merged: Item[];
  opened: Item[];
  fixed: Item[];
  closedUnmerged: Item[];
  waiting: Item[];
  reverts: Item[];
  releases: Item[];
  hot: Item | null;
  commits: { count: number; authors: { login: string; avatar: string; count: number }[] };
  ci: { total: number; success: number; failure: number; passRate: number | null; worst: { name: string; failures: number } | null };
}

export interface Raw {
  repo: any;
  closedPulls: any[];
  openPulls: any[];
  issues: any[];
  commits: any[];
  runs: any[];
  releases: any[];
}

const WAITING_AFTER_HOURS = 48;
const WAITING_UNTIL_DAYS = 45; // older than this is abandoned, not waiting
const HOUR = 3_600_000;

const person = (u: any) => ({ author: String(u?.login ?? "ghost"), avatar: String(u?.avatar_url ?? "") });

const labels = (x: any): string[] => (Array.isArray(x?.labels) ? x.labels.map((l: any) => String(l?.name ?? l)).slice(0, 5) : []);

const FIRST_TIME = new Set(["FIRST_TIMER", "FIRST_TIME_CONTRIBUTOR"]);

/** How much a merged pull request deserves the front page. Discussion and reactions outrank recency. */
export const newsworthiness = (item: Item): number =>
  (item.comments ?? 0) * 2 + (item.reactions ?? 0) * 3 + Math.min((item.body ?? "").length / 200, 4) +
  ((item.labels ?? []).some((l) => /breaking|feat|security|major/i.test(l)) ? 5 : 0) +
  (/^(feat|fix)(\(|!|:)/i.test(item.title) ? 1 : 0) - (/^(chore|deps|build|ci)(\(|:)|dependabot|renovate|bump /i.test(item.title + " " + item.author) ? 6 : 0);

export function shapeFacts(raw: Raw, from: Date, to: Date): Facts {
  const inWindow = (iso: unknown) => {
    const t = Date.parse(String(iso ?? ""));
    return !Number.isNaN(t) && t >= from.getTime() && t <= to.getTime();
  };

  // The issues endpoint lists pull requests too, and is the only list that carries comment and reaction counts.
  const social = new Map<number, { comments: number; reactions: number }>();
  for (const i of raw.issues) social.set(i.number, { comments: i.comments ?? 0, reactions: i.reactions?.total_count ?? 0 });

  const pr = (p: any, at: string): Item => ({
    ref: `pr:${p.number}`,
    number: p.number,
    title: clip(p.title, 160),
    url: p.html_url,
    ...person(p.user),
    at,
    body: clip(plain(p.body), 600),
    labels: labels(p),
    comments: social.get(p.number)?.comments ?? 0,
    reactions: social.get(p.number)?.reactions ?? 0,
    firstTimer: FIRST_TIME.has(p.author_association),
  });

  const issue = (i: any, at: string): Item => ({
    ref: `issue:${i.number}`,
    number: i.number,
    title: clip(i.title, 160),
    url: i.html_url,
    ...person(i.user),
    at,
    body: clip(plain(i.body), 300),
    labels: labels(i),
    comments: i.comments ?? 0,
    reactions: i.reactions?.total_count ?? 0,
  });

  const merged = raw.closedPulls
    .filter((p) => p.merged_at && inWindow(p.merged_at))
    .map((p) => pr(p, p.merged_at))
    .sort((a, b) => newsworthiness(b) - newsworthiness(a))
    .slice(0, 12);

  const closedPrs = raw.closedPulls.filter((p) => !p.merged_at && inWindow(p.closed_at)).map((p) => pr(p, p.closed_at));

  const onlyIssues = raw.issues.filter((i) => !i.pull_request);
  const opened = onlyIssues.filter((i) => inWindow(i.created_at)).map((i) => issue(i, i.created_at)).slice(0, 8);
  const fixed = onlyIssues.filter((i) => i.state === "closed" && i.state_reason !== "not_planned" && inWindow(i.closed_at)).map((i) => issue(i, i.closed_at)).slice(0, 8);
  const notPlanned = onlyIssues.filter((i) => i.state === "closed" && i.state_reason === "not_planned" && inWindow(i.closed_at)).map((i) => issue(i, i.closed_at));

  const age = (p: any) => to.getTime() - Date.parse(p.created_at);
  const waiting = raw.openPulls
    .filter((p) => !p.draft && !/\[bot\]$/.test(p.user?.login ?? "") && age(p) > WAITING_AFTER_HOURS * HOUR && age(p) < WAITING_UNTIL_DAYS * 24 * HOUR)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .slice(0, 5)
    .map((p) => pr(p, p.created_at));

  const commitsInWindow = raw.commits.filter((c) => inWindow(c.commit?.author?.date ?? c.commit?.committer?.date));
  const byAuthor = new Map<string, { login: string; avatar: string; count: number }>();
  for (const c of commitsInWindow) {
    const login = String(c.author?.login ?? c.commit?.author?.name ?? "unknown");
    const entry = byAuthor.get(login) ?? { login, avatar: String(c.author?.avatar_url ?? ""), count: 0 };
    entry.count++;
    byAuthor.set(login, entry);
  }

  const reverts = commitsInWindow
    .filter((c) => /^revert\b/i.test(c.commit?.message ?? ""))
    .slice(0, 3)
    .map((c): Item => ({
      ref: `commit:${String(c.sha).slice(0, 7)}`,
      title: clip(String(c.commit.message).split("\n")[0], 160),
      url: c.html_url,
      ...person(c.author ?? { login: c.commit?.author?.name }),
      at: c.commit?.author?.date ?? "",
    }));

  const releases = raw.releases
    .filter((r) => !r.draft && inWindow(r.published_at))
    .slice(0, 3)
    .map((r): Item => ({
      ref: `release:${r.tag_name}`,
      title: clip(r.name || r.tag_name, 120),
      url: r.html_url,
      ...person(r.author),
      at: r.published_at,
      body: clip(plain(r.body), 500),
    }));

  const finished = raw.runs.filter((r) => r.status === "completed" && (r.conclusion === "success" || r.conclusion === "failure"));
  const success = finished.filter((r) => r.conclusion === "success").length;
  const failure = finished.length - success;
  const failuresByName = new Map<string, number>();
  for (const r of finished) if (r.conclusion === "failure") failuresByName.set(r.name, (failuresByName.get(r.name) ?? 0) + 1);
  const worst = [...failuresByName.entries()].sort((a, b) => b[1] - a[1])[0];

  const discussed = onlyIssues.filter((i) => inWindow(i.updated_at) && (i.comments ?? 0) >= 3).sort((a, b) => b.comments - a.comments)[0];

  return {
    repo: {
      owner: raw.repo.owner?.login ?? "",
      name: raw.repo.name ?? "",
      description: clip(raw.repo.description, 200),
      stars: raw.repo.stargazers_count ?? 0,
      forks: raw.repo.forks_count ?? 0,
      openIssues: raw.repo.open_issues_count ?? 0,
      language: raw.repo.language ?? "",
      avatar: raw.repo.owner?.avatar_url ?? "",
    },
    window: { from: from.toISOString(), to: to.toISOString(), hours: Math.round((to.getTime() - from.getTime()) / HOUR), slow: false },
    merged,
    opened,
    fixed,
    closedUnmerged: [...closedPrs, ...notPlanned].slice(0, 5),
    waiting,
    reverts,
    releases,
    hot: discussed ? issue(discussed, discussed.updated_at) : null,
    commits: { count: commitsInWindow.length, authors: [...byAuthor.values()].sort((a, b) => b.count - a.count).slice(0, 6) },
    ci: { total: finished.length, success, failure, passRate: finished.length ? success / finished.length : null, worst: worst ? { name: clip(worst[0], 60), failures: worst[1] } : null },
  };
}

/** Number of things worth writing about. Below the threshold the edition widens its window. */
export const newsCount = (f: Facts): number =>
  f.merged.length + f.opened.length + f.fixed.length + f.closedUnmerged.length + f.reverts.length + f.releases.length;

/** Every item an edition may cite, keyed by ref. The newsroom may only write about refs found here. */
export const refIndex = (f: Facts): Map<string, Item> => {
  const index = new Map<string, Item>();
  for (const list of [f.merged, f.opened, f.fixed, f.closedUnmerged, f.waiting, f.reverts, f.releases]) for (const item of list) index.set(item.ref, item);
  if (f.hot) index.set(f.hot.ref, f.hot);
  return index;
};

export type Weather = "clear" | "fair" | "showers" | "storm" | "calm";

/** The CI forecast is decided by the numbers, not by a model. */
export const weatherOf = (ci: Facts["ci"]): Weather =>
  ci.passRate === null ? "calm" : ci.passRate >= 0.97 ? "clear" : ci.passRate >= 0.85 ? "fair" : ci.passRate >= 0.6 ? "showers" : "storm";
