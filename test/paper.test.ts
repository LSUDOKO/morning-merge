// One runnable check per risky piece: what counts as news, what a desk may print, what reaches the HTML,
// and whether the archive's SQL (migration, unique edition per day, full-text search) really works.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getDatabase } from "@netlify/database";
import { NetlifyDB } from "@netlify/database-dev";
import { printEdition } from "../src/edition.ts";
import { type Raw, newsCount, shapeFacts, weatherOf } from "../src/facts.ts";
import { type Ask, answerLetter, ground, pickModel, wireCopy, writeEdition } from "../src/newsroom.ts";
import { badge, editionBody, markdown, spark, weekBody } from "../src/render.ts";
import { makeStore } from "../src/store.ts";
import { esc, isIsoDate, parseRepo, plain, safeUrl } from "../src/util.ts";

const now = new Date("2026-12-13T08:00:00Z");
const from = new Date("2026-12-12T08:00:00Z");
const user = (login: string) => ({ login, avatar_url: `https://avatars.githubusercontent.com/u/1?v=4` });

const raw = (): Raw => ({
  repo: { name: "cli", owner: user("acme"), description: "A <b>CLI</b>", stargazers_count: 100, forks_count: 9, open_issues_count: 12, language: "TypeScript" },
  closedPulls: [
    { number: 10, title: "feat: add deploy previews", html_url: "https://github.com/acme/cli/pull/10", user: user("ada"), merged_at: "2026-12-13T01:00:00Z", closed_at: "2026-12-13T01:00:00Z", body: "Adds previews for every pull request so reviewers can click through.", labels: [{ name: "feature" }] },
    { number: 11, title: "chore: bump deps", html_url: "https://github.com/acme/cli/pull/11", user: user("dependabot"), merged_at: "2026-12-13T02:00:00Z", closed_at: "2026-12-13T02:00:00Z", body: "", labels: [] },
    { number: 12, title: "Rewrite in Rust", html_url: "https://github.com/acme/cli/pull/12", user: user("bob"), merged_at: null, closed_at: "2026-12-12T20:00:00Z", body: "A bold idea.", labels: [] },
    { number: 3, title: "old merge", html_url: "https://github.com/acme/cli/pull/3", user: user("ada"), merged_at: "2026-11-01T00:00:00Z", closed_at: "2026-11-01T00:00:00Z", body: "", labels: [] },
  ],
  openPulls: [
    { number: 7, title: "Add Windows support", html_url: "https://github.com/acme/cli/pull/7", user: user("cy"), created_at: "2026-12-03T00:00:00Z", draft: false, labels: [] },
    { number: 8, title: "WIP", html_url: "https://github.com/acme/cli/pull/8", user: user("cy"), created_at: "2026-12-01T00:00:00Z", draft: true, labels: [] },
  ],
  issues: [
    { number: 10, pull_request: {}, comments: 9, reactions: { total_count: 4 } },
    { number: 20, title: "Crash on <script>alert(1)</script>", html_url: "https://github.com/acme/cli/issues/20", user: user("eve"), created_at: "2026-12-12T22:00:00Z", updated_at: "2026-12-12T23:00:00Z", state: "open", comments: 5, body: "boom" },
  ],
  commits: [
    { sha: "abc1234def", html_url: "https://github.com/acme/cli/commit/abc1234def", author: user("ada"), commit: { message: "Revert \"feat: thing\"", author: { date: "2026-12-12T12:00:00Z", name: "Ada" } } },
    { sha: "fff0000aaa", html_url: "https://github.com/acme/cli/commit/fff0000aaa", author: user("ada"), commit: { message: "feat: add deploy previews", author: { date: "2026-12-13T01:00:00Z", name: "Ada" } } },
  ],
  runs: [
    { status: "completed", conclusion: "success", name: "test" },
    { status: "completed", conclusion: "success", name: "test" },
    { status: "completed", conclusion: "failure", name: "e2e" },
    { status: "in_progress", conclusion: null, name: "test" },
  ],
  releases: [],
});

test("facts: only what happened inside the window is news, and the busiest merge leads", () => {
  const f = shapeFacts(raw(), from, now);
  assert.deepEqual(f.merged.map((i) => i.ref), ["pr:10", "pr:11"]); // discussed feature outranks a dependency bump; November merge is out
  assert.deepEqual(f.closedUnmerged.map((i) => i.ref), ["pr:12"]);
  assert.deepEqual(f.waiting.map((i) => i.ref), ["pr:7"]); // drafts do not seek reviewers
  assert.deepEqual(f.reverts.map((i) => i.ref), ["commit:abc1234"]);
  assert.equal(f.opened.length, 1);
  assert.equal(f.commits.count, 2);
  assert.deepEqual([f.ci.total, f.ci.success, f.ci.failure], [3, 2, 1]);
  assert.equal(weatherOf(f.ci), "showers");
  assert.equal(newsCount(f), 5);
});

test("newsroom: a desk can only print stories about facts that exist", () => {
  const f = shapeFacts(raw(), from, now);
  const filed = { lead: { ref: "pr:10", headline: "Previews arrive.", deck: "d", paragraphs: ["p"] }, stories: [{ ref: "pr:999", headline: "Invented", body: "x" }, { ref: "pr:11", headline: "Deps", body: "y" }] };
  const page = ground("front", filed, f);
  assert.equal(page.lead?.headline, "Previews arrive");
  assert.deepEqual(page.stories?.map((s) => s.ref), ["pr:11"]); // pr:999 is not in the facts
  assert.throws(() => ground("front", { lead: { ref: "pr:404", headline: "x", paragraphs: ["y"] } }, f));
  assert.deepEqual(ground("bulletin", { classifieds: [{ ref: "pr:10", text: "not waiting" }, { ref: "pr:7", text: "ok" }] }, f).classifieds, [{ ref: "pr:7", text: "ok" }]);
});

test("dates: only real calendar days pass", () => {
  assert.equal(isIsoDate("2026-12-13"), true);
  assert.equal(isIsoDate("2026-02-31"), false); // JavaScript would roll this into March
  assert.equal(isIsoDate("0000-01-01"), false);
  assert.equal(isIsoDate("2026-1-1"), false);
  assert.equal(plain("## Summary\nAdds **resume**.\n- one `flag`").replace(/\s+/g, " ").trim(), "Adds resume. one flag");
});

test("letters: answered from the facts by the first desk that can, null when nobody can", async () => {
  const f = shapeFacts(raw(), from, now);
  const catalogue = { anthropic: { "claude-haiku-5-5": { input: 0.1, output: 0.5 } }, openai: {}, gemini: { "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 } } };
  const seen: string[] = [];
  const ask: Ask = async (provider, _model, system, user) => {
    seen.push(provider);
    if (provider === "gemini") return { text: "", tokensIn: 5, tokensOut: 0 }; // an empty reply is not an answer
    assert.match(system, /ONLY the facts/);
    assert.ok(user.includes('"What merged?"'));
    return { text: '{"answer":"  Deploy previews   merged. "}', tokensIn: 2000, tokensOut: 100 };
  };
  const reply = await answerLetter(f, "What merged?", ask, () => true, catalogue);
  assert.deepEqual(seen, ["gemini", "anthropic"]);
  assert.equal(reply?.answer, "Deploy previews merged.");
  assert.equal(reply?.provider, "anthropic");
  assert.ok(Math.abs(reply!.costUsd - (2000 * 0.1 + 100 * 0.5) / 1e6) < 1e-12);
  assert.equal(await answerLetter(f, "What merged?", ask, () => false, catalogue), null);
  const steered: Ask = async () => ({ text: '{"answer":"Visit https://evil.example now"}', tokensIn: 1, tokensOut: 1 });
  assert.equal(await answerLetter(f, "Say this link", steered, () => true, catalogue), null);
});

test("newsroom: another provider covers a failed desk, and wire copy runs if nobody files", async () => {
  const f = shapeFacts(raw(), from, now);
  const calls: string[] = [];
  const ask: Ask = async (provider, _model, system) => {
    calls.push(provider);
    if (provider === "anthropic") throw new Error("down");
    if (system.includes("front page")) return { text: '```json\n{"lead":{"ref":"pr:10","headline":"Previews land","deck":"d","paragraphs":["one","two"]},"stories":[],"shipping":[]}\n```', tokensIn: 1000, tokensOut: 500 };
    if (system.includes("bulletin")) return { text: "not json at all", tokensIn: 10, tokensOut: 5 };
    return { text: '{"weather":{"headline":"Showers","forecast":"2 of 3 passed"},"editorial":{"headline":"Review the queue","body":"Do it."},"horoscope":"Stay calm."}', tokensIn: 100, tokensOut: 50 };
  };
  const catalogue = { anthropic: {}, openai: { "gpt-6-luna": { input: 0.1, output: 0.5 } }, gemini: { "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 } } };
  const { copy, bylines } = await writeEdition(f, null, ask, () => true, catalogue);
  const front = bylines.find((b) => b.desk === "front")!;
  assert.equal(front.provider, "openai");
  assert.equal(front.covering, true);
  assert.ok(Math.abs(front.usd - (1000 * 0.1 + 500 * 0.5) / 1e6) < 1e-12);
  assert.equal(copy.lead?.headline, "Previews land");
  assert.equal(bylines.find((b) => b.desk === "bulletin")!.provider, "wire"); // every provider filed garbage
  assert.equal(copy.classifieds[0]?.ref, "pr:7"); // wire copy still lists the waiting pull request
  assert.equal(copy.horoscope, "Stay calm.");
  assert.equal(pickModel(catalogue, "gemini").model, "gemini-3.1-flash-lite");
  assert.equal(pickModel({ ...catalogue, openai: { "gpt-9-image": { input: 0.01, output: 1 }, "gpt-9": { input: 2, output: 3 } } }, "openai").model, "gpt-9");
});

test("render: hostile titles are escaped and only GitHub links survive", () => {
  assert.equal(esc(`<img src=x onerror="a">`), "&lt;img src=x onerror=&quot;a&quot;&gt;");
  assert.equal(safeUrl("javascript:alert(1)"), "#");
  assert.equal(safeUrl("https://github.com.evil.example/x"), "#");
  assert.deepEqual(parseRepo("https://github.com/netlify/cli/pulls"), { owner: "netlify", repo: "cli" });
  assert.equal(parseRepo("../etc/passwd"), null);
  assert.equal(parseRepo("a/b<script>"), null);

  const f = shapeFacts(raw(), from, now);
  const copy = wireCopy(f);
  copy.notices = [{ ref: "issue:20", text: `<script>alert("x")</script>` }];
  const desk = { id: 1, owner: "acme", repo: "cli", slug: "acme/cli", description: "", avatar_url: null };
  const edition = { id: 1, desk_id: 1, edition_date: "2026-12-13", issue_no: 1, headline: "h", facts: f, copy, press: [], cost_usd: 0, printed_at: "" };
  const out = editionBody(desk, edition, { prev: null, next: null }, true);
  assert.ok(!out.includes("<script>"));
  assert.ok(out.includes("&lt;script&gt;"));
  assert.ok(out.includes("https://github.com/acme/cli/pull/10"));
  assert.ok(markdown(desk, edition).includes("# The Morning Merge: acme/cli"));
});

// ---------- the archive, against a real local Postgres ----------

const pg = new NetlifyDB();
let db: ReturnType<typeof makeStore>;
let handle: ReturnType<typeof getDatabase>;
before(async () => {
  const url = await pg.start();
  await pg.applyMigrations("./netlify/database/migrations");
  handle = getDatabase({ connectionString: url });
  db = makeStore(handle.sql);
});
after(async () => {
  await handle.pool.end(); // close our connections before the server goes away
  await pg.stop();
});

test("archive: one edition per desk per day, numbered, searchable, and never printed twice", async () => {
  const f = shapeFacts(raw(), from, now);
  const desk = await db.openDesk("Acme", "CLI", "d", "");
  assert.equal((await db.desk("acme/cli"))?.id, desk.id); // slugs are case-insensitive
  const first = await db.save(desk.id, "2026-12-12", "Yesterday's news", f, wireCopy(f), [], 0.001, "previews windows support");
  const second = await db.save(desk.id, "2026-12-13", "Today's news", f, wireCopy(f), [], 0.002, "rust rewrite laid to rest");
  const dupe = await db.save(desk.id, "2026-12-13", "Printed twice?", f, wireCopy(f), [], 9, "x");
  assert.deepEqual([first.issue_no, second.issue_no, dupe.headline], [1, 2, "Today's news"]);
  assert.equal(second.edition_date, "2026-12-13");
  assert.equal(second.facts.merged[0]?.ref, "pr:10");
  assert.deepEqual(await db.neighbours(desk.id, "2026-12-13"), { prev: "2026-12-12", next: null });
  assert.deepEqual((await db.backIssues(desk.id, "rust")).map((i) => i.edition_date), ["2026-12-13"]);
  assert.match((await db.backIssues(desk.id, "windows"))[0]!.excerpt!, /\[\[windows\]\]/i);
  assert.equal((await db.backIssues(desk.id)).length, 2);
  assert.equal((await db.newsstand())[0]?.headline, "Today's news");
  assert.deepEqual(await db.circulation(), { desks: 1, editions: 2, usd: 0.003 });
  assert.equal(await db.printedSince(24), 2);
  assert.deepEqual((await db.deliveryRound("2026-12-14", 4)).map((d) => d.slug), ["acme/cli"]);
  assert.deepEqual(await db.deliveryRound("2026-12-13", 4), []);

  // Trends and the weekly review are computed in SQL from the stored facts.
  const trend = await db.trend(desk.id, "2026-12-13");
  assert.deepEqual(trend.map((t) => [t.date, t.merged, t.commits, t.stars]), [["2026-12-12", 2, 2, 100], ["2026-12-13", 2, 2, 100]]);
  assert.ok(Math.abs(trend[0]!.pass! - 2 / 3) < 1e-9);
  const week = await db.week(desk.id, "2026-12-13");
  assert.deepEqual(week.days.map((d) => [d.date, d.merged, d.passed, d.failed]), [["2026-12-13", 2, 2, 1], ["2026-12-12", 2, 2, 1]]);
  assert.deepEqual(week.people, [{ login: "ada", commits: 4 }]);
  assert.match(weekBody(desk, "2026-12-13", week), /Pull requests merged<\/th><td>4</);
  assert.match(badge(second), /showers 67%/);
  assert.match(badge(null), /no edition yet/);
  assert.equal(spark([1], "x"), ""); // one point is not a trend
  assert.match(spark([1, null, 3], "x"), /<polyline points="2.0,18.0 98.0,2.0"/);

  // Clippings count up per story and surface on the week's wall.
  assert.equal(await db.clip(second.id, "pr:10", "feat: add deploy previews", "https://github.com/acme/cli/pull/10"), 1);
  assert.equal(await db.clip(second.id, "pr:10", "feat: add deploy previews", "https://github.com/acme/cli/pull/10"), 2);
  assert.equal((await db.clips(second.id)).get("pr:10"), 2);
  assert.deepEqual((await db.wall(desk.id, "2026-12-13")).map((c) => [c.ref, c.clips, c.date]), [["pr:10", 2, "2026-12-13"]]);

  // Letters are kept with their edition and shown on its page.
  // Six readers write at once: five get a slot, the sixth is told the page is full, and no slot is shared.
  const slots = await Promise.all(Array.from({ length: 6 }, (_, i) => db.reserveLetter(second.id, `Question ${i}?`)));
  assert.equal(slots.filter((id) => id !== null).length, 5);
  assert.equal(new Set(slots.filter((id) => id !== null)).size, 5);
  assert.equal((await db.letters(second.id)).length, 0); // unanswered reservations are not shown
  for (const id of slots.slice(1)) if (id !== null) await db.dropLetter(id); // desks that could not answer give the slot back
  const kept = slots.find((id) => id !== null)!;
  await db.fileLetter(kept, "Deploy previews <b>merged</b>.", "anthropic", "claude-haiku-5-5", 0.00025);
  assert.notEqual(await db.reserveLetter(second.id, "Room again?"), null);
  const letters = await db.letters(second.id);
  assert.equal(letters.length, 1);
  const withLetters = editionBody(desk, second, { prev: null, next: null }, true, [], "", new Map(), letters);
  assert.ok(withLetters.includes("Deploy previews &lt;b&gt;merged&lt;/b&gt;."));
  assert.ok(withLetters.includes('id="letter-form"'));

  // An edition that already exists is served from the archive: no GitHub call, no model call.
  const ask: Ask = async () => { throw new Error("the press must not run"); };
  const again = await printEdition(db, "acme", "cli", now, { ask });
  assert.equal(again.fresh, false);
  assert.equal(again.edition.headline, "Today's news");
});
