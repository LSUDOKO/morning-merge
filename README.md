# The Morning Merge

A daily newspaper for any public GitHub repository. Name a repository and three AI desks read what happened since yesterday, then print one page: the merge that matters on the front, pull requests still waiting for review in the classifieds, CI as the weather forecast.

Built for [Netlify Unwrapped](https://www.netlify.com/unwrapped/), week 2, theme: work tools ("something your team will open every morning").

Live: https://morning-merge.netlify.app

## How it uses the Netlify primitives

**Netlify AI Gateway** is the newsroom. Each edition is written by three desks working in parallel, each staffed by a different provider, each SDK constructed with no arguments and no API keys:

| Desk | Writes | Provider |
| --- | --- | --- |
| Front page | Lead story, secondary stories, release notes | Anthropic |
| Bulletin | Want-ads for PRs awaiting review, notices, obituaries, corrections | OpenAI |
| Weather and opinion | CI forecast, editorial, on-call horoscope | Google Gemini |

- If a provider fails, the next one covers that desk. If nobody files, the desk's columns run as plain wire copy, so the paper always prints.
- Models are chosen at run time from the gateway's live catalogue (`/api/v1/ai-gateway/providers/detailed`), which also supplies the prices used to print each edition's real cost, in credits, on the page.
- **Letters to the editor**: a reader asks a question about an edition and a desk answers from that edition's facts only. The answer is stored, so it is paid for once and every later reader sees it. Five letters per edition: a letter reserves a numbered slot in Postgres before any model is called, so concurrent readers cannot exceed the cap or spend credits on answers that will not print. Letters and answers containing links are refused, and editions older than a week take no new mail.
- Desks only write prose. Every number and link comes from the GitHub API, and any entry citing a pull request that is not in the facts is dropped before print (`ground()` in `src/newsroom.ts`).

**Netlify Database** is the archive. An edition is written once and read from Postgres ever after.

- `desks` and `editions` tables, created by the migration in `netlify/database/migrations/`.
- One edition per desk per day (`UNIQUE (desk_id, edition_date)`), so two readers arriving together cannot print twice.
- Each edition starts where the previous one stopped, and the ticker shows the change in stars and open issues since the last edition.
- Back issues are full-text searchable (generated `tsvector` column, GIN index, `websearch_to_tsquery`).
- The newsstand on the home page, the RSS feed and the Markdown edition are all queries over the same rows.
- A scheduled function delivers the morning edition for desks that were read this week.
- **The almanac**: sparklines of merges, commits, CI pass rate, open issues and stars over the last 14 editions, read straight out of each edition's stored JSONB.
- **The week in review** (`/:owner/:repo/week`): seven days of totals and the top committers, added up in SQL (`jsonb_array_elements`, `SUM`), with no model involved.
- **Clippings**: readers clip the stories that matter; the week's most clipped stories go on the newsroom wall. A clipping is a counter per story and stores nothing about the reader.
- **README badge** (`/:owner/:repo/badge.svg`): the latest CI forecast as a badge that links a team back to its paper.

## Pages

- `/` the newsstand: latest edition of every desk
- `/:owner/:repo` today's edition (prints it on first visit)
- `/:owner/:repo/:date` a back issue, `/:owner/:repo/:date.md` the same as Markdown for agents
- `/:owner/:repo/archive?q=` back issues and search
- `/:owner/:repo/feed.xml` RSS
- `/:owner/:repo/week` the week in review
- `/:owner/:repo/:date.json` the edition with its facts, prose and bylines
- `/:owner/:repo/badge.svg` CI weather badge
- `/llms.txt` how agents read and print editions

Left and right arrow keys turn to the previous and next edition.

## Layout

```
netlify/functions/pages.mts      renders every page from the database
netlify/functions/print.mts      POST /api/print, rate-limited
netlify/functions/clip.mts       POST /api/clip, a reader clips a story
netlify/functions/letter.mts     POST /api/letter, a reader's question answered from the facts
netlify/functions/delivery.mts   scheduled morning delivery
netlify/database/migrations/     schema
src/github.ts, src/facts.ts      fetch and shape the facts
src/newsroom.ts                  the three desks, grounding, wire copy
src/store.ts, src/edition.ts     archive queries, print pipeline
src/render.ts                    HTML, RSS, Markdown
public/                          stylesheet, press script
```

No framework and no build step: functions return HTML.

## Deploy it

1. The Netlify team must be on a credit-based plan (AI Gateway and Netlify Database do not exist on legacy plans).
2. `netlify link`, then `netlify deploy` for a preview. The first deploy provisions the database and applies the four migrations.
3. `netlify deploy --prod` once. AI Gateway switches on after the first production deploy.
4. Optional: `netlify env:set GITHUB_TOKEN <token with no scopes>`.
5. Open `/netlify/cli` (or any repository) to print the first edition.

Each production deploy costs credits, so iterate on previews.

## Run it

```bash
npm install
netlify link                          # needs a team on a credit-based plan
netlify dev                           # starts a local Postgres too
netlify database migrations apply     # first time only
npm run check                         # typecheck + tests (tests start their own in-memory Postgres)
```

AI Gateway works locally only after the project has one production deploy. Until then every desk runs wire copy.

Optional environment variables:

- `GITHUB_TOKEN`: a token with no scopes raises GitHub's limit from 60 to 5,000 requests an hour.
- `PRESS_RUN_LIMIT`: most editions printed in any 24 hours across all desks (default 60), to protect a free plan's credits.

## Reader data

No accounts and no cookies. A clipping is stored as a count per story. A letter's question and answer are stored and shown with the edition. The browser's local storage remembers which stories that browser clipped. Nothing else about readers is kept.

To take a letter off the page, set `hidden = true` on its row in the `letters` table with a new migration or the Netlify Database console.

## Limits worth knowing

- The paper's day is the UTC day.
- Only public repositories.
- A busy repository's week can exceed the 100 most recently updated issues GitHub returns in one page; the daily window is unaffected.
