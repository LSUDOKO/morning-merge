const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape text for HTML content and attribute values. */
export const esc = (value: unknown): string => String(value ?? "").replace(/[&<>"']/g, (c) => ESC[c]!);

/** Only links to GitHub leave the page; anything else becomes "#". */
export const safeUrl = (url: unknown): string =>
  typeof url === "string" && /^https:\/\/(github\.com|avatars\.githubusercontent\.com)\//.test(url) ? url : "#";

export const clip = (text: unknown, max: number): string => {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + "…";
};

/** Markdown and HTML from a pull request body, reduced to the plain sentences inside it. */
export const plain = (markdown: unknown): string =>
  String(markdown ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}#{1,6}\s.*$/gm, " ") // template headings ("## Summary") carry no news
    .replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, "")
    .replace(/[*`~]+/g, "")
    .replace(/https?:\/\/\S+/g, " ");

/** The paper's day is the UTC day. ponytail: one timezone for everyone; add a per-desk timezone if teams ask. */
export const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

export const isIsoDate = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s < "2000-01-01") return false;
  const t = Date.parse(s + "T00:00:00Z");
  // JavaScript rolls 2026-02-31 over to March; Postgres rejects it. Only dates that survive a round trip are real.
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
};

export const longDate = (iso: string): string =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });

export const shortDate = (iso: string): string =>
  new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  });

export const roman = (n: number): string => {
  const table: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of table) while (n >= v) { out += s; n -= v; }
  return out || "I";
};

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

/** Accepts "owner/repo" or a pasted github.com URL. Returns null for anything else. */
export const parseRepo = (input: unknown): { owner: string; repo: string } | null => {
  const s = String(input ?? "").trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "");
  const [owner, repo, ...rest] = s.split("/");
  if (!owner || !repo || !OWNER.test(owner) || !REPO.test(repo) || repo === "." || repo === "..") return null;
  // A pasted URL may carry /pulls, /tree/main and so on; the first two segments are the repository.
  void rest;
  return { owner, repo };
};

/** USD to Netlify credits ($1 = 180 credits). */
export const credits = (usd: number): number => usd * 180;

export const fmtCredits = (usd: number): string => {
  const c = credits(usd);
  return c === 0 ? "0" : c < 0.01 ? "<0.01" : c.toFixed(2);
};

/** Each answered letter costs credits; five is a full letters page. */
export const LETTERS_PER_EDITION = 5;

/** The CDN cache tag for every page of one desk; printing a new edition purges it. */
export const deskTag = (d: { owner: string; repo: string }) => `desk:${d.owner}/${d.repo}`.toLowerCase();
