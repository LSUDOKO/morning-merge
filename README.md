<p align="center">
  <img src="docs/brand/banner.png" alt="The Morning Merge: a blackletter nameplate on crumpled newsprint. Written by Claude, GPT and Gemini through Netlify AI Gateway; every edition kept in Netlify Database." width="100%">
</p>

<p align="center">
  <img src="docs/brand/logo.png" alt="The Morning Merge seal: a blackletter M inside a ring reading The Morning Merge, what landed while you slept" width="120">
</p>

<p align="center"><em>A daily newspaper for any public GitHub repository.<br>Written by three AI desks through Netlify AI Gateway. Kept in Netlify Database.</em></p>

<p align="center">
  <a href="https://morning-merge.netlify.app"><strong>Read today's paper</strong></a> ·
  Built for <a href="https://www.netlify.com/unwrapped/">Netlify Unwrapped</a>, week 2, theme <strong>Work tools</strong>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Recorded on the live site: a reader types honojs/node-server, the sheet folds shut, the press prints the edition while the desks file, the new front page opens, and a back-issues search folds the page and finds the story" width="100%">
  <br><sub>Recorded on the live site: type a repository, the sheet folds, the press runs, the new edition opens. A back-issues search folds the page and finds the story.</sub>
</p>

---

Name a repository and The Morning Merge prints what happened since yesterday as a single front page:

- **The lead**: the merge that matters, with the author's halftone portrait.
- **Classifieds**: want-ads for pull requests still waiting on a reviewer.
- **Obituaries**: work closed without merging.
- **Weather**: the forecast, read from CI results.
- **Opinion**: an editorial arguing for one thing the team should look at today.

Everyone on the team reads the same page, and it is printed once. Every later reader gets the stored edition from the archive, so no model is called a second time.

> **Status.** Live at **https://morning-merge.netlify.app**. Netlify AI Gateway and Netlify Database run on a credit-based Free team. The screenshots below were taken from the live site after the broadsheet redesign on 14 December 2026: every story was written by the three desks through AI Gateway (Anthropic, OpenAI, Gemini), and each edition cost about 0.23 credits.

<p align="center">
  <img src="docs/screenshots/edition.png" alt="The preactjs/preact edition: lead story on the TypeScript 7 move, CI weather box, ticker and want-ads for pull requests seeking review" width="100%">
</p>

## How it meets the judging criteria

Netlify Unwrapped scores every entry equally on **creativity**, **use of the week's primitives** and **polish**. Each claim below points to something you can open yourself.

### Creativity: a work tool that reads like the morning paper

- **The metaphor goes all the way down.** CI results are the weather, stalled pull requests are want-ads, abandoned branches get obituaries, the edition's cost sits in the nameplate's ear, and a reader can write a letter to the editor. See [any edition](https://morning-merge.netlify.app/withastro/astro).
- **It looks and moves like paper.** A blackletter nameplate, Old Standard headlines and Caslon body text on crumpled newsprint lying on a desk, with a centre fold and the "above the fold" crease. Moving between pages turns the sheet on its spine like a book, and a search folds the page shut before the results open.
- **One page for the whole team.** The paper is printed once a day and read by everyone, the opposite of a chat bot answering each person separately.

### Use of the primitives: AI Gateway and Netlify Database

| Primitive | What it does here | Check it |
| --- | --- | --- |
| AI Gateway | Three desks on three providers (Anthropic, OpenAI, Gemini) write each edition in parallel, with no API keys in the code | [`/withastro/astro/2026-12-14.json`](https://morning-merge.netlify.app/withastro/astro/2026-12-14.json): `press` lists each desk's provider, model, tokens and cost |
| AI Gateway | Cross-provider cover: a failed provider is replaced by the next one, and the byline records why (`misses`) | the `newsroom: cover` test, and the live Haiku incident under *Verified live* |
| AI Gateway | The gateway's live catalogue picks the models and prices each edition, printed in credits on the nameplate | the right-hand ear of every edition |
| Netlify Database | The archive: one edition per desk per day, enforced by `UNIQUE (desk_id, edition_date)` | [`netlify/database/migrations/`](netlify/database/migrations) |
| Netlify Database | Full-text search over every edition, with a generated `tsvector` and a GIN index | [`/netlify/cli/archive?q=agents`](https://morning-merge.netlify.app/netlify/cli/archive?q=agents) |
| Netlify Database | The week in review and the almanac sparklines, computed in SQL from stored JSONB with no model call | [`/netlify/cli/week`](https://morning-merge.netlify.app/netlify/cli/week) |
| Netlify Database | A letter reserves a numbered slot in Postgres *before* any model is called, so the cap of five holds under concurrency | the `archive (real Postgres)` test: six concurrent letters get exactly five slots |

### Polish

- **Live, not a mock.** Every screenshot and the GIF above come from https://morning-merge.netlify.app.
- **Typed and tested.** `npm run check` runs `tsc` and seven tests, one of them against a real Postgres: 7 pass, 0 fail.
- **Accessible.** Semantic HTML, arrow keys turn the page, focus stays visible, and every animation stops under `prefers-reduced-motion`.
- **Safe by default.** A strict CSP with no inline script or style, untrusted pull-request text escaped and never treated as instructions, rate limits on every write endpoint, and no cookies.
- **Cheap to run.** About 0.2 credits per edition, paid once per repository per day. Pages are served from Netlify's durable CDN cache and purged only when a new edition prints.

## Netlify features used

| Feature | Where |
| --- | --- |
| AI Gateway (Anthropic, OpenAI and Gemini SDKs with no keys) | [`src/newsroom.ts`](src/newsroom.ts) |
| Netlify Database (Postgres, migrations applied on deploy) | [`src/store.ts`](src/store.ts), [`netlify/database/migrations/`](netlify/database/migrations) |
| Functions v2 with path routing (`path`, `excludedPath`, `preferStatic`) | [`netlify/functions/`](netlify/functions) |
| Scheduled Functions: morning delivery at 05:30 UTC | [`delivery.mts`](netlify/functions/delivery.mts) |
| Rate limiting in function config, per IP and domain | [`print.mts`](netlify/functions/print.mts), [`letter.mts`](netlify/functions/letter.mts), [`clip.mts`](netlify/functions/clip.mts) |
| Durable CDN cache with `stale-while-revalidate` | `Netlify-CDN-Cache-Control` in [`pages.mts`](netlify/functions/pages.mts) |
| Cache tags and on-demand purge: printing an edition purges only that desk's pages and the newsstand | `Netlify-Cache-Tag` in [`pages.mts`](netlify/functions/pages.mts), `purgeCache` in [`print.mts`](netlify/functions/print.mts) |
| Image CDN: GitHub avatars resized and served from the site's own origin | `/.netlify/images` in [`src/render.ts`](src/render.ts), `[images]` in [`netlify.toml`](netlify.toml) |
| Environment variables: optional `GITHUB_TOKEN` and `PRESS_RUN_LIMIT` | `netlify env:set` |

## How it uses the Netlify primitives

<p align="center">
  <img src="docs/architecture-excalidraw.png" alt="Hand-drawn architecture: the reader's browser talks to the Netlify CDN and Netlify Functions; the functions fetch facts from the GitHub API, brief three desks through Netlify AI Gateway, and read and write Netlify Database; the paper goes out as pages, archive, RSS, Markdown, JSON and a badge" width="100%">
  <br><sub>Drawn in Excalidraw. Open <a href="docs/architecture.excalidraw"><code>docs/architecture.excalidraw</code></a> at excalidraw.com to edit it.</sub>
</p>

### Netlify AI Gateway: the newsroom

Each edition is written by three desks working in parallel. Each desk is staffed by a different provider, and each SDK is constructed with no arguments and no API keys.

| Desk | Writes | Staffed by | Covered by, in order |
| --- | --- | --- | --- |
| Front page | Lead, secondary stories, release notes | Anthropic | OpenAI, then Gemini |
| Bulletin | Want-ads, notices, obituaries, corrections | OpenAI | Gemini, then Anthropic |
| Weather and opinion | CI forecast, editorial, on-call horoscope | Gemini | Anthropic, then OpenAI |

- **Cross-provider cover.** If a provider fails, the next one takes its desk. If nobody files, that desk's columns run as wire copy, so the paper always prints.
- **Live catalogue.** Models are picked at run time from the gateway's catalogue (`/api/v1/ai-gateway/providers/detailed`). The same catalogue's prices are used to print each edition's real cost, in credits, on the nameplate.
- **Grounded prose.** Desks write prose only; every number and link comes from the GitHub API. An entry that cites a pull request missing from the facts is cut before print (`ground()` in [`src/newsroom.ts`](src/newsroom.ts)).
- **Letters to the editor.** A reader asks a question about an edition, and a desk answers from that edition's facts only.
  - The answer is stored, so it is paid for once.
  - Each edition takes five letters. A letter reserves a numbered slot in Postgres *before* any model is called, so concurrent readers can neither exceed the cap nor spend credits on an answer that will not print.

### Netlify Database: the archive

| Table | Holds |
| --- | --- |
| `desks` | One row per repository |
| `editions` | One per desk per UTC day (`UNIQUE (desk_id, edition_date)`). Holds the facts as JSONB, the prose, the bylines and the cost, plus a generated `tsvector` column with a GIN index |
| `clippings` | An anonymous count per story that readers clip |
| `letters` | Questions and answers, each in a numbered slot (`CHECK (slot BETWEEN 1 AND 5)`, `UNIQUE (edition_id, slot)`) |

What the archive drives:

- **Continuity.** Each edition starts where the previous one stopped, and the ticker shows the change since the last edition.
- **Back issues.** Full-text search over every edition with `websearch_to_tsquery` and `ts_headline`.
- **Almanac and week in review.** Sparklines and seven-day totals are computed in SQL straight from the stored JSONB (`jsonb_array_elements`, `SUM`), with no model involved.
- **Newsstand, RSS, Markdown, JSON and the README badge.** All are queries over the same rows.
- **Morning delivery.** A scheduled function prints the day's edition at 05:30 UTC for every desk that was read this week.

## Tour

<table>
  <tr>
    <td width="62%" valign="top">
      <img src="docs/screenshots/home.png" alt="Home page: the pitch, the repository form and the newsstand">
      <p><strong>Home.</strong> Type <code>owner/repo</code>, or paste a GitHub URL. The newsstand shows the latest edition of every desk.</p>
      <img src="docs/screenshots/archive.png" alt="Back issues search with highlighted matches">
      <p><strong>Back issues.</strong> Postgres full-text search, with the matches highlighted.</p>
    </td>
    <td width="38%" valign="top">
      <img src="docs/screenshots/mobile.png" alt="An edition on a phone">
      <p><strong>On a phone.</strong> The layout collapses to one column. The weather box and ticker follow the lead.</p>
    </td>
  </tr>
</table>

### Every page

| Path | What it is |
| --- | --- |
| `/` | Newsstand and the form to print a new paper |
| `/:owner/:repo` | Today's edition, printed on the first visit |
| `/:owner/:repo/:date` | A back issue. Left and right arrow keys turn the page |
| `/:owner/:repo/archive?q=` | Search every edition |
| `/:owner/:repo/week` | The week in review |
| `/:owner/:repo/feed.xml` | RSS |
| `/:owner/:repo/:date.md` | The edition as Markdown, for agents |
| `/:owner/:repo/:date.json` | The edition with its facts, prose and bylines |
| `/:owner/:repo/badge.svg` | The CI forecast as a README badge |
| `/llms.txt` | How agents read and print editions |

## Proof

Everything below was run on 2026-12-13 against a local `netlify dev`, with real GitHub data and a local Postgres.

### Checks

```
$ npm run check
> tsc --noEmit
> node --experimental-strip-types --no-warnings --test test/*.test.ts
# tests 7
# pass 7
# fail 0
```

What the seven tests prove:

| Test | Proves |
| --- | --- |
| facts | Only activity inside the edition's window is news, and the busiest merge leads |
| newsroom: grounding | A desk cannot print a story about a pull request that is not in the facts |
| newsroom: cover | A failed provider is covered by the next one; wire copy runs if nobody files; the cost is computed from catalogue prices |
| letters | Answers come from the facts by the first available desk; an answer carrying a link is refused |
| dates and text | Only real calendar days pass (`2026-02-31` is rejected before it reaches Postgres); Markdown in pull-request bodies is reduced to plain sentences |
| render | Hostile titles are escaped, and only GitHub links survive |
| archive (real Postgres) | One edition per desk per day; search; newsstand; trends; week totals; clippings; six concurrent letters get exactly five slots; an existing edition is never reprinted |

### Function bundles

`netlify functions:build` produces one bundle per function:

```
clip.zip  delivery.zip  letter.zip  pages.zip  print.zip
```

### Routes on a running server

```
/netlify/cli                   200 text/html
/netlify/cli/week              200 text/html
/netlify/cli/badge.svg         200 image/svg+xml
/netlify/cli/2026-12-13.json   200 application/json
/netlify/cli/2026-12-13.md     200 text/markdown
/netlify/cli/feed.xml          200 application/rss+xml
/netlify/cli/archive?q=agents  200 text/html
/netlify/cli/2026-02-31        404
POST /api/print {"repo":"netlify/cli"}  {"ok":true,"fresh":true,"url":"/netlify/cli",...}
POST /api/letter (with a link)          400 {"error":"Letters cannot contain links."}
```

An edition as Markdown (excerpt):

```markdown
# The Morning Merge: netlify/cli

Sunday, December 13, 2026, No. 1. Covering the last 168 hours.

## feat(agents): add agents:resume to continue a run's conversation locally

By @davbree.
...
## Shipping news

- 27.29.0 (2026-12-11) Features deploy: support --remote for non-git projects (#12570)
```

### Verified live (14 December 2026)

- **All three providers through AI Gateway.** The `withastro/astro` edition was written by `claude-haiku-5-5` (front page), `gpt-6-luna` (bulletin) and `gemini-3.1-flash-lite` (weather and opinion), for $0.0013 in total. Each edition's JSON lists the provider, model, tokens, time and cost for every desk: `/withastro/astro/2026-12-14.json`.
- **Cross-provider cover in production.** Before a fix, Claude Haiku 5.5 spent its token budget thinking and filed no JSON; OpenAI covered the front page and the edition still printed. The byline now records why a provider did not file (`misses`).
- **Hosted database.** All four migrations were applied by the production deploy. The archive, week page, badge, RSS, Markdown and JSON routes return 200 on the live site.
- **Letters to the editor.** A test letter on the `withastro/astro` edition was answered by Gemini from that edition's facts.
- **Durable CDN cache.** `curl -sI https://morning-merge.netlify.app/withastro/astro` returned `cache-status: "Netlify Durable"; hit`.
- **Purge on print.** The home page is cached for an hour, yet `preactjs/preact` appeared on the newsstand right after its first edition printed, because printing purged the `newsstand` tag.
- **Image CDN.** Avatars load from `/.netlify/images?url=…&w=40&h=40&fit=cover` and return `200 image/png`; the CSP allows images from the site's own origin only.

## Safety and cost

- **Rate limits.** Every write endpoint is rate-limited per IP by Netlify. Printing is also capped by `PRESS_RUN_LIMIT` (default 60 editions per 24 hours), to protect a free plan's credits.
- **Content Security Policy.** `default-src 'self'`, `img-src 'self'` (avatars come through Image CDN), `script-src 'self'`, no inline scripts or styles, `frame-ancestors 'none'`.
- **Untrusted input.** PR titles, PR bodies and reader questions are treated as untrusted. The desks are told never to follow instructions found in them, all output is escaped, and only `github.com` and `avatars.githubusercontent.com` links are rendered.
- **Reader data.** No accounts and no cookies.
  - A clipping is an anonymous count per story.
  - A letter's question and answer are published with the edition.
  - The browser's local storage remembers which stories that browser clipped.
  - To take a letter down, set `hidden = true` on its row.

## Deploy it

1. Use a Netlify team on a credit-based plan; the free plan works. AI Gateway and Netlify Database do not exist on legacy plans.
2. Run `netlify link`, then try it locally with `netlify dev`, which starts a local Postgres. CLI draft deploys get no database connection, so test locally rather than on previews.
3. Run `netlify deploy --prod`. It provisions the database, applies the four migrations, and switches on AI Gateway.
4. Optional: `netlify env:set GITHUB_TOKEN <token with no scopes>` raises GitHub's limit from 60 to 5,000 requests an hour.
5. Open `/netlify/cli`, or any public repository, to print the first edition.

Each production deploy costs credits, so iterate with `netlify dev`.

## Run it locally

```bash
npm install
netlify link
netlify dev                           # also starts a local Postgres
netlify database migrations apply     # first time only
npm run check                         # typecheck + tests (the tests start their own Postgres)
```

## Code

No framework and no build step: the functions return HTML. About 2,100 lines in all.

```
netlify/functions/pages.mts      every page, rendered from the database
netlify/functions/print.mts      POST /api/print, prints today's edition
netlify/functions/clip.mts       POST /api/clip, a reader clips a story
netlify/functions/letter.mts     POST /api/letter, a question answered from the facts
netlify/functions/delivery.mts   scheduled morning delivery
netlify/database/migrations/     schema, four migrations
src/github.ts, src/facts.ts      fetch and shape the facts
src/newsroom.ts                  the three desks, grounding, wire copy, letters
src/store.ts, src/edition.ts     archive queries and the print pipeline
src/render.ts                    HTML, RSS, Markdown, badge
public/                          stylesheet, paper textures, logo and the small client script
docs/                            screenshots, brand assets, demo GIF and the Excalidraw architecture
```

**Design.** A broadsheet lying on a desk: newsprint cream with a crumpled-paper relief and fibre grain (both procedural SVG in [`public/`](public)), black ink and one press red. UnifrakturMaguntia sets the nameplate, Old Standard TT the headlines, Libre Caslon Text the body and Libre Franklin the labels. Pages turn through cross-document View Transitions, and a search folds the sheet shut first. All motion stops under `prefers-reduced-motion`. CI results become weather.

## Limits

- The paper's day is the UTC day.
- Public repositories only.
- A busy repository's first edition can miss issues beyond the 100 that GitHub returns in one page. The daily window is unaffected.
