<p align="center">
  <img src="docs/brand/logo.png" alt="The Morning Merge seal" width="96">
</p>

<h1 align="center">For the Judges — The Morning Merge</h1>

<p align="center"><em>A daily newspaper for any public GitHub repository.<br>
Written by three AI desks through Netlify AI Gateway. Kept in Netlify Database.</em></p>

<p align="center">
  <a href="https://morning-merge.netlify.app"><strong>Live site</strong></a> ·
  Built for <a href="https://www.netlify.com/unwrapped/">Netlify Unwrapped</a>, week 2, theme <strong>Work tools</strong><br>
  Full documentation, architecture diagrams and code proof: <a href="README.md">README.md</a>
</p>

This sheet maps the three official judging criteria to evidence you can verify yourself in under a minute each: a live URL to open, or a named file and line to read. No claim below requires trusting us.

**The three official criteria (Netlify Unwrapped judging):**

1. **Creativity:** how original and fun the idea is, and how well it fits the week's theme (Week 2: Work tools).
2. **Use of the primitive:** how well the project uses that week's Netlify features, which for Week 2 are AI Gateway and Netlify Database.
3. **Polish:** how finished and smooth it feels, including the design, the UX and whether it actually works live.

---

## Entry facts

| Field | Value |
| --- | --- |
| Live site | https://morning-merge.netlify.app (no login, no keys, works for any public repo) |
| Week / theme | Week 2 (8–14 Dec 2026) · **Work tools** — "something your team will open every morning" |
| Week 2 primitives used | **Netlify AI Gateway** (all prose) **and Netlify Database** (all state) — at least one is required; this app's core features stand on both |
| Try it with | Any public GitHub repo, e.g. `withastro/astro`, `netlify/cli`, `preactjs/preact` — or paste a full github.com URL |
| Cost to run | ~0.23 Netlify credits per edition, paid once per repo per day (measured live below); press capped at 60 editions/24h |
| Checks | `npm run check` → TypeScript + 7 tests incl. a real-Postgres suite: **7 pass, 0 fail** (re-run 14 Dec 2026) |

## 30-second judge verification tour

| # | Open this | What you are verifying |
| --- | --- | --- |
| 1 | https://morning-merge.netlify.app | Newsstand + print form; circulation totals (desks, editions, credits spent) in the nameplate ears |
| 2 | https://morning-merge.netlify.app/withastro/astro | A full live edition: lead + portrait, CI weather box, ticker, want-ads, obituaries, opinion, colophon with per-desk model/cost, letters |
| 3 | https://morning-merge.netlify.app/withastro/astro/2026-12-14.json | The `press` array: Anthropic, OpenAI and Gemini desks that wrote *this* edition, with model, tokens, ms and USD cost per desk |
| 4 | https://morning-merge.netlify.app/netlify/cli/archive?q=agents | Netlify Database full-text search with highlighted excerpts across all stored editions |
| 5 | https://morning-merge.netlify.app/netlify/cli/week | Week in review computed in SQL from the archive — no model call involved |
| 6 | https://morning-merge.netlify.app/netlify/cli/badge.svg and `/feed.xml`, `/2026-12-14.md` | Agent/machine outputs: CI-weather badge, RSS, Markdown edition |
| 7 | Arrow keys ← → on any edition | Page-turn UX between consecutive editions |
| 8 | Type a repo never printed (e.g. `honojs/node-server`) | The pressroom: sheet folds, press runs (~seconds), new edition opens and is now cached for everyone |

---

## Scorecard — criterion by criterion

| Criterion | Official definition | What "top of the list" looks like | In The Morning Merge | Live proof | Code proof |
| --- | --- | --- | --- | --- | --- |
| **1 · Creativity** | How original and fun the idea is, and how well it fits the week's theme (Week 2: Work tools) | An idea you have not seen before, that is genuinely delightful to use, and that is a natural fit for the theme rather than forced onto it | A morning newspaper for your repository: CI is the weather forecast, stalled PRs are want-ads seeking reviewers, closed-unmerged work gets obituaries, reverts are corrections, readers clip stories and write letters to the editor, and the paper pre-prints itself at 05:30 UTC so it is waiting when the team wakes up. One shared page for the whole team, printed once — the opposite of a per-user chatbot | [Live edition](https://morning-merge.netlify.app/withastro/astro) · [recorded demo](docs/demo.gif) · [badge](https://morning-merge.netlify.app/netlify/cli/badge.svg) | [`weatherOf()`](src/facts.ts#L211-L213) · [`shapeFacts()` classes](src/facts.ts#L111-L129) · [pressroom + fold UX](public/press.js#L15-L28) · [05:30 delivery](netlify/functions/delivery.mts#L21-L23) |
| **2 · Use of the primitive** | How well the project uses that week's Netlify features (Week 2: AI Gateway and Netlify Database) | The primitive powers a core feature, used deeply — not a token call in a corner. Removing it removes the product | **AI Gateway** writes every word: 3 provider SDKs with no keys in code, desks in parallel, runtime catalogue model-picking and pricing, cross-provider cover with recorded misses, fact-grounding so desks cannot invent news, letters answered from stored facts. **Netlify Database** holds everything: race-proof daily archive, GIN full-text search, SQL analytics over JSONB, letter slots enforced in Postgres before any model spend. Remove either, and there is no paper | [JSON bylines](https://morning-merge.netlify.app/withastro/astro/2026-12-14.json) · [archive search](https://morning-merge.netlify.app/netlify/cli/archive?q=agents) · [week in review](https://morning-merge.netlify.app/netlify/cli/week) | [`askGateway()` no-key SDKs](src/newsroom.ts#L98-L128) · [`loadCatalogue()/pickModel()`](src/newsroom.ts#L64-L87) · [`ground()`](src/newsroom.ts#L218-L248) · [`save()` ON CONFLICT](src/store.ts#L62-L70) · [`reserveLetter()`](src/store.ts#L170-L185) · [4 migrations](netlify/database/migrations) |
| **3 · Polish** | How finished and smooth it feels, including the design, the UX and whether it actually works live | Shipped, working, designed, accessible, safe, tested, documented — nothing left as a demo stub | Production site (recorded demo, live screenshots); complete broadsheet design system with paper motion that respects `prefers-reduced-motion`; full UX states (pressroom, errors, quiet days, full letters page); semantic HTML, skip link, keyboard paging; strict CSP, escaped output, rate limits; durable CDN cache with tag purges; 7/7 tests incl. real Postgres; honest limits documented | [Production routes](#live-verification-outputs) · cache header `Netlify Durable` (below) · [screenshots in README](README.md#tour) | [`test/paper.test.ts`](test/paper.test.ts) · [CSP in pages.mts](netlify/functions/pages.mts#L18) · [view transitions](public/styles.css#L70-L75) · [a11y](public/press.js#L32-L37) |

---

## 1 · Creativity — deep dive

*Official definition: how original and fun the idea is, and how well it fits the week's theme (Week 2: Work tools).*

| Element | Why it is original / fun | Work-tools fit (why a team actually opens this) | Proof |
| --- | --- | --- | --- |
| **A newspaper for a repo** | Nobody expects the morning stand-up to arrive as a printed broadsheet; the form makes a dry activity feed memorable and scannable | One page, read once at 9am, replaces 40 notifications + CI tab + PR queue | [Live edition](https://morning-merge.netlify.app/withastro/astro) |
| **CI as weather** | The forecast category (clear/fair/showers/storm/calm) is decided by pass-rate thresholds in code — the model only narrates real numbers, so the metaphor is honest | A glanceable `storm` in the nameplate ear tells you builds are red before you open anything | [`weatherOf()`](src/facts.ts#L211-L213) · weather box on every edition |
| **Want-ads for stalled PRs** | PRs waiting >48h (non-draft, non-bot, <45 days) are written as classified ads: "Seeks a reviewer. Apply to @…" | Surfaces the exact queue that blocks teams, with days waiting stated | [`waiting` rule](src/facts.ts#L125-L129) · bulletin desk in [`assignments()`](src/newsroom.ts#L163-L175) |
| **Obituaries & corrections** | Work closed unmerged gets a short respectful obituary; reverts are newspaper `Corrections` — dry wit without mocking anyone | Teaches the team what died and why, instead of silently vanishing branches | [`src/newsroom.ts`](src/newsroom.ts#L163-L175) |
| **Cost in the nameplate ear** | Every edition prints its own AI bill in credits ("0.23 credits is what this edition cost to write") like a newspaper's cover price | Radical cost transparency for the team's shared tool; readers see the press is cheap and shared | Colophon + ears in [`render.ts`](src/render.ts#L129-L142) · [`credits()` $1=180](src/util.ts#L68-L74) |
| **Letters to the editor** | Readers ask the newsroom a question about *that edition*; a desk answers from its stored facts only, and the exchange is published with the paper | Turns a broadcast into a conversation about the repo's own history | [Letters on any edition](https://morning-merge.netlify.app/withastro/astro) · [`answerLetter()`](src/newsroom.ts#L324-L340) |
| **Clip this story + weekly wall** | One click clips a story (anonymous count); the most-clipped stories headline the week-in-review's "newsroom wall" | The team collectively flags what mattered — a social signal no dashboard has | [`clip.mts`](netlify/functions/clip.mts) · [`wall()`](src/store.ts#L162-L168) |
| **Morning pre-print (05:30 UTC)** | A scheduled function prints the day's editions before anyone wakes up, like a real paper hitting the doorstep | The tool is ready at stand-up time with zero click; "something your team will open every morning" taken literally | [`delivery.mts`](netlify/functions/delivery.mts#L8-L23) |
| **Paper motion** | Page-turn View Transitions, a search that folds the sheet shut, a pressroom with rollers while the desks file — all disabled under `prefers-reduced-motion` | Delight without cost: the same motion teaches where you are (previous/next edition) | [`styles.css`](public/styles.css#L70-L75) · [`press.js`](public/press.js#L15-L28) |
| **Agent editions** | Every edition is also Markdown, JSON with bylines/cost, RSS, and a shields-style CI badge for the repo README, plus `/llms.txt` | Fits modern work tools: humans read the front page, agents read the .md | [`.md`](https://morning-merge.netlify.app/netlify/cli/2026-12-14.md) · [`/llms.txt`](https://morning-merge.netlify.app/llms.txt) |

**Theme fit in one sentence:** Week 2 asks for work tools; this is a tool a team opens first thing every morning, that pre-prints itself overnight, that everyone reads identically, and that costs the team 0.23 credits a day.

---

## 2 · Use of the primitives — deep dive

*Official definition: how well the project uses that week's Netlify features (Week 2: AI Gateway and Netlify Database).*

### Netlify AI Gateway

| Core feature powered | Depth of use (beyond basics) | What breaks without it | Proof |
| --- | --- | --- | --- |
| All edition prose, by three parallel desks on three providers | Anthropic (front page), OpenAI (bulletin), Gemini (weather/opinion) file concurrently via `Promise.all`; each desk has its own brief, output schema and token budget | No lead, no classifieds, no editorial — no paper | [`writeEdition()`](src/newsroom.ts#L301-L313) · [live JSON `press`](https://morning-merge.netlify.app/withastro/astro/2026-12-14.json) |
| Zero API keys in the codebase | Gateway injects credentials; SDKs are constructed with no key argument (timeout/retry only); `staffed()` checks injected env | Keys would have to ship in the repo/function env per provider | [`askGateway()`](src/newsroom.ts#L98-L128) · [`staffed()`](src/newsroom.ts#L89-L91) |
| Runtime model selection + honest pricing | Live catalogue fetched from `api.netlify.com/api/v1/ai-gateway/providers/detailed`; preferred cheap models first, else cheapest *text* model (image/audio/embed filtered); catalogue prices compute per-desk USD → credits printed on the paper | Hard-coded model names would rot; cost on the nameplate would be fiction | [`loadCatalogue()/pickModel()`](src/newsroom.ts#L64-L87) · nameplate ear + colophon |
| Provider-outage resilience (cover + wire) | Per-desk provider order; failures recorded as `misses` in the byline; next provider covers; if nobody files, plain wire copy from facts runs so the paper always prints; empty columns never erase wire facts | One provider outage = no edition that day | [`fileCopy()`](src/newsroom.ts#L277-L295) · [`wireCopy()`](src/newsroom.ts#L254-L273) · cover test [`paper.test.ts`](test/paper.test.ts#L99-L121) |
| Anti-hallucination grounding | Desks write prose only; every entry must cite a ref present in the GitHub facts for its own column, or it is cut before print; the weather category is computed, not modeled | Invented PRs, wrong numbers, phantom links in a team tool | [`ground()`](src/newsroom.ts#L218-L248) · grounding test [`paper.test.ts`](test/paper.test.ts#L60-L68) |
| Letters Q&A from stored facts | First available provider (Gemini → Anthropic → OpenAI) answers from that edition's facts only; link-bearing answers refused; answer stored so it is paid for once | Chat-style answers that drift from the edition, re-billed per reader | [`answerLetter()`](src/newsroom.ts#L324-L340) · [letters endpoint](netlify/functions/letter.mts) |
| Provider-quirk handling in one place | Anthropic thinking disabled (it burns max_tokens before writing JSON); OpenAI `reasoning_effort:"none"` with 400-retry; Gemini forced JSON MIME; 25s call timeouts | Silent empty filings from reasoning models | [`src/newsroom.ts`](src/newsroom.ts#L96-L128) |

### Netlify Database

| Core feature powered | Depth of use (beyond basics) | What breaks without it | Proof |
| --- | --- | --- | --- |
| The archive: one edition per desk per day, forever | 4 deploy-applied migrations; `UNIQUE (desk_id, edition_date)` + `ON CONFLICT DO NOTHING` makes concurrent first-prints race-proof and idempotent; issue numbers increment in SQL | Every reader would re-print and re-pay; no back issues | [`save()`](src/store.ts#L62-L70) · [`20261213090000_create_newsroom.sql`](netlify/database/migrations/20261213090000_create_newsroom.sql#L13-L30) |
| Full-text search over all editions | Generated stored `tsvector` + GIN index; `websearch_to_tsquery` + `ts_rank` + `ts_headline` highlighted excerpts | Back issues would be unfindable | [`backIssues()`](src/store.ts#L80-L91) · [live search](https://morning-merge.netlify.app/netlify/cli/archive?q=agents) |
| Week in review + almanac analytics | 7-day totals and top committers computed in SQL from stored JSONB (`jsonb_array_elements`, `GROUP BY`, `SUM`) — zero model calls; ticker deltas come from the previous edition's stored facts | Analytics would need a second system or fresh LLM summarisation daily | [`week()/trend()`](src/store.ts#L115-L146) · [live week page](https://morning-merge.netlify.app/netlify/cli/week) |
| Letters cap enforced before model spend | A letter reserves 1 of 5 numbered slots in Postgres (`CHECK 1–5`, `UNIQUE (edition_id, slot)`, `generate_series` race handling, 2-min stale reclaim) *before* any gateway call; six concurrent letters get exactly five slots — proven against real Postgres | Concurrent readers could overspend credits on answers that never print | [`reserveLetter()`](src/store.ts#L170-L185) · [`20261213140000_letter_slots.sql`](netlify/database/migrations/20261213140000_letter_slots.sql#L17-L18) · [concurrency test](test/paper.test.ts#L198-L212) |
| Newsstand, circulation, most-clipped wall, delivery round | `DISTINCT ON` latest-per-desk newsstand; `SUM(cost_usd)` circulation; clipped-wall joins; scheduled delivery picks desks read this week missing today | No home page, no continuity, no morning pre-print | [`src/store.ts`](src/store.ts#L93-L113) · [`deliveryRound()`](src/store.ts#L200-L207) |
| Pay-once economics | Pipeline returns today's stored edition if present (zero GitHub + zero model calls — test stub throws if called); `PRESS_RUN_LIMIT` caps prints at 60/day | Unbounded credit spend on a free team | [`printEdition()`](src/edition.ts#L24-L28) · [`printedSince()`](src/store.ts#L104-L107) |

### Supporting Netlify platform features (also in use)

| Feature | Where |
| --- | --- |
| Functions v2 path routing (`/:owner/:repo/:third`, `excludedPath`, `preferStatic`) | [`netlify/functions/pages.mts`](netlify/functions/pages.mts#L97-L102) |
| Scheduled Functions (cron `30 5 * * *`, parallel `Promise.allSettled`) | [`netlify/functions/delivery.mts`](netlify/functions/delivery.mts#L8-L23) |
| Declarative rate limiting (print 6/min, letter 3/min, clip 20/min, per IP+domain) | Function `config` in [`print.mts`](netlify/functions/print.mts#L28), [`letter.mts`](netlify/functions/letter.mts#L42), [`clip.mts`](netlify/functions/clip.mts#L28) |
| Durable CDN cache + `stale-while-revalidate` + cache tags; `purgeCache` on print (desk + newsstand tags only) | [`pages.mts` headers](netlify/functions/pages.mts#L7-L20) · [`print.mts`](netlify/functions/print.mts#L15) |
| Image CDN (`/.netlify/images`, remote avatars only via `[images]` regex) | [`render.ts` avatar()](src/render.ts#L72-L74) · [`netlify.toml`](netlify.toml#L15-L17) |
| No-build static publish (`public/`) + function-rendered pages; header rules in `netlify.toml` | [`netlify.toml`](netlify.toml#L1-L13) |
| **Netlify CLI end-to-end** — linked project (`status`), database provisioning + migrations (`database status`: 4 applied, 0 pending), local dev with Postgres (`dev`: all 5 functions loaded, localhost 200s), `functions:build` bundles, masked `env:list`, production deploys via `deploy --prod` (8 deploys listed, latest `ready` 14 Dec) | [CLI proof outputs in README](README.md#built-developed-and-deployed-with-the-netlify-cli) |

---

## 3 · Polish — deep dive

*Official definition: how finished and smooth it feels, including the design, the UX and whether it actually works live.*

| Area | Standard a top entry should meet | This project | Proof |
| --- | --- | --- | --- |
| Works live | Real production URL, core flow usable immediately, no login wall | Live since before the deadline; print any public repo instantly; recorded demo + screenshots are from production | https://morning-merge.netlify.app · [demo GIF](docs/demo.gif) · outputs below |
| Design | A deliberate visual identity, not a template | Broadsheet system: UnifrakturMaguntia nameplate, Old Standard headlines, Libre Caslon body, Libre Franklin labels; procedural crumpled-newsprint SVG textures; press red accent | [`public/styles.css`](public/styles.css) · [`public/crumple.svg`](public/crumple.svg) |
| UX states | Loading, empty, error and success states all designed | Pressroom animation with staged status messages while printing; quiet-day edition; letters-full and errors explained in newspaper voice; 404s for bad dates/repos | [`printingBody()`](src/render.ts#L259-L272) · [`press.js`](public/press.js#L92-L122) |
| Responsive | Usable on a phone at stand-up | 3-column front page collapses at 54rem/30rem; weather + ticker follow the lead | [`styles.css` breakpoints](public/styles.css#L423-L443) · mobile screenshot in [README tour](README.md#tour) |
| Accessibility | Semantic, keyboard-navigable, motion-safe | Skip link, landmarks, `th scope` tables, aria-live press status, arrow-key paging guarded against form typing, `prefers-reduced-motion` kills all animation | [`press.js`](public/press.js#L32-L37) · [`styles.css` reduced motion](public/styles.css#L454-L456) |
| Safety | Untrusted input handled; no credential or spend footguns | Strict CSP (no inline script/style); all output escaped; only github.com links survive; prompt-injection house rules; rate limits + daily press cap; no accounts/cookies | [CSP](netlify/functions/pages.mts#L18) · [`esc()/safeUrl()`](src/util.ts#L1-L8) · hostile-input test [`paper.test.ts`](test/paper.test.ts#L123-L141) |
| Tests | Automated proof, incl. the risky parts | `tsc` + 7 tests: facts windowing/ranking, grounding, cover/wire fallback, letters fallback + link refusal, date validity, XSS escaping, and a real-Postgres archive suite (migrations, FTS, concurrency slots, print-once) | [`test/paper.test.ts`](test/paper.test.ts) · output below |
| Performance | Fast repeat reads; no wasted model calls | Durable CDN cache (home 1h + SWR, editions tagged per desk), tag purge only for the printed desk; editions print once per day per repo | [`pages.mts` cache headers](netlify/functions/pages.mts#L7-L20) · live `cache-status` below |
| Cost control | A free-plan app that cannot burn its credits | ~0.23 credits/edition; `PRESS_RUN_LIMIT` 60/day; letters capped in Postgres before spend; stored answers repaid never | [`edition.ts`](src/edition.ts#L7-L8) · cost table below |
| Documentation | Judges can verify without reading the whole repo | README with rendered Mermaid architecture/sequence/ER diagrams, feature inventory with file:line proofs, deploy steps; this sheet; `/llms.txt` for agents | [README.md](README.md) · [judges.md](judges.md) |

---

## Live verification outputs

Re-run by the team on **14 December 2026** against production and a local tree (reproduce with the curl commands shown):

**Tests**

```
$ npm run check
> tsc --noEmit
> node --experimental-strip-types --no-warnings --test test/*.test.ts
# tests 7
# pass 7
# fail 0
```

**Routes (production)**

```
GET /                                          200 text/html
GET /netlify/cli/archive?q=agents              200 text/html
GET /netlify/cli/week                          200 text/html
GET /netlify/cli/badge.svg                     200 image/svg+xml
GET /netlify/cli/feed.xml                      200 application/rss+xml
GET /netlify/cli/2026-12-14.md                 200 text/markdown
GET /withastro/astro/2026-12-14.json           200 application/json
GET /llms.txt                                  200 text/plain
GET /.netlify/images?url=…avatars…&w=80&h=80   200 image/png
```

**Today's edition bylines** — `GET /withastro/astro/2026-12-14.json`, `press` array:

| Desk | Provider (AI Gateway) | Model | Tokens in/out | Cost |
| --- | --- | --- | --- | --- |
| Front page | Anthropic | `claude-haiku-5-5` | 1,623 / 705 | $0.000515 |
| Bulletin | OpenAI | `gpt-6-luna` | 1,455 / 237 | $0.000264 |
| Weather + opinion | Gemini | `gemini-3.1-flash-lite` | 590 / 225 | $0.000485 |
| **Edition total** | | | | **$0.001264 ≈ 0.23 credits**, desks ran in parallel (≤4s) |

**Netlify CLI (the project is linked, developed and deployed through it)** — `netlify-cli/27.29.0`:

```
$ netlify status            → project morning-merge, team LSUDOKO's team,
                              https://morning-merge.netlify.app (auth in OS keychain)
$ netlify database status   → 🟢 Database enabled · 🟢 Applied migrations (4) · Pending (0)
$ netlify api listSiteDeploys → latest: 2026-12-14T13:09Z ready production
                              "prod: delivery purge, contrast, og" (+7 earlier deploys)
$ netlify functions:build --src netlify/functions
                            → clip.zip · pages.zip · delivery.zip · letter.zip · print.zip
$ netlify env:list          → GITHUB_TOKEN only, value masked ****** (never in repo)
$ netlify dev --port 8899   → Local dev server ready · Loaded function ×5 ·
                              GET / 200 · GET /netlify/cli 200 (localhost)
```

Full outputs (email redacted): [README — Built, developed and deployed with the Netlify CLI](README.md#built-developed-and-deployed-with-the-netlify-cli).

**Cache + security headers** — `curl -sI https://morning-merge.netlify.app/withastro/astro`:

```
cache-status: "Netlify Durable"; … stored
cache-status: "Netlify Edge"; … stored
content-security-policy: default-src 'self'; img-src 'self'; …
server: Netlify
```

---

## Honest limits (polish includes knowing them)

| Limit | Why it's acceptable / what's done about it |
| --- | --- |
| One UTC day for everyone | Deliberate simplicity; per-desk timezones are the named next feature |
| Public repos only | Private repos 404 at the GitHub fetch and are never printed — a safety property, not a stub |
| Busy repo's first edition may miss issues beyond GitHub's first 100 | Daily window since last edition is unaffected; documented in README |
| Letters close after 8 days, max 5 per edition | Prevents stale questions and unbounded spend; cap enforced in SQL |
| If the gateway catalogue is unreachable, cost is recorded as unknown (0) | Printing never fails because pricing did; models fall back to preferences |
| Printing page needs JavaScript to auto-start | Without JS it still shows the latest edition link; reading/search never need JS |

---

<p align="center"><em>The Morning Merge — printed on Netlify: prose through AI Gateway, archive in Netlify Database.</em><br>
Netlify Unwrapped Week 2 · Work tools · <a href="https://morning-merge.netlify.app">morning-merge.netlify.app</a> · <a href="README.md">Full README</a></p>
