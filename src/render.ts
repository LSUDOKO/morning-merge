// Every page is a server-rendered HTML string. All dynamic text passes through esc(); all links through safeUrl().
import { type Facts, type Item, type Weather, refIndex, weatherOf } from "./facts.ts";
import type { Byline, Copy, Entry } from "./newsroom.ts";
import type { Clipping, Desk, Letter, Edition, EditionCard, TrendPoint, WeekDay } from "./store.ts";
import { LETTERS_PER_EDITION, esc, fmtCredits, longDate, safeUrl, shortDate } from "./util.ts";

const SITE = "The Morning Merge";
const MOTTO = "What landed while you slept";
const n = (x: number) => x.toLocaleString("en-US");
const plural = (count: number, one: string, many = one + "s") => `${n(count)} ${count === 1 ? one : many}`;

// ---------- shell ----------

interface PageOptions { title: string; description: string; path: string; body: string; origin: string; noindex?: boolean; feed?: string }

export function page(o: PageOptions): string {
  const url = o.origin + o.path;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
${o.noindex ? '<meta name="robots" content="noindex">' : ""}
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${SITE}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(o.origin)}/og.png">
<meta name="twitter:card" content="summary_large_image">
${o.feed ? `<link rel="alternate" type="application/rss+xml" title="${esc(o.title)}" href="${esc(o.feed)}">` : ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Libre+Franklin:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<a class="skip" href="#content">Skip to the paper</a>
<div class="sheet">
${o.body}
</div>
<script src="/press.js" defer></script>
</body>
</html>`;
}

// ---------- shared pieces ----------

const WEATHER_ICON: Record<Weather, string> = {
  clear: `<circle cx="24" cy="24" r="9"/><path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2"/>`,
  fair: `<circle cx="17" cy="17" r="7"/><path d="M17 3v4M3 17h4M7 7l3 3M27 7l-3 3"/><path d="M16 38h20a7 7 0 0 0 0-14 10 10 0 0 0-19 3 6 6 0 0 0-1 11z" class="fill"/>`,
  showers: `<path d="M13 28h23a8 8 0 0 0 0-16 11 11 0 0 0-21 3 7 7 0 0 0-2 13z" class="fill"/><path d="M16 34l-2 7M25 34l-2 7M34 34l-2 7"/>`,
  storm: `<path d="M13 26h23a8 8 0 0 0 0-16 11 11 0 0 0-21 3 7 7 0 0 0-2 13z" class="fill"/><path d="M26 28l-6 9h6l-3 8 9-11h-6l3-6z" class="bolt"/>`,
  calm: `<path d="M6 18h26a5 5 0 1 0-5-5M6 26h34M6 34h20a5 5 0 1 1-5 5"/>`,
};

const weatherIcon = (w: Weather) => `<svg class="wx" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">${WEATHER_ICON[w]}</svg>`;

function nameplate(left: string, right: string, home = false): string {
  const title = home ? `<h1 class="title">${SITE}</h1>` : `<a class="title" href="/">${SITE}</a>`;
  return `<header class="nameplate">
  <div class="ear">${left}</div>
  <div class="plate">${title}<p class="motto">${MOTTO}</p></div>
  <div class="ear ear-right">${right}</div>
</header>`;
}

// Avatars go through Netlify Image CDN: resized, converted and cached at the edge, served from our own origin.
const avatar = (url: string, size: number, alt = "") =>
  url ? `<img src="/.netlify/images?url=${encodeURIComponent(safeUrl(url))}&amp;w=${size * 2}&amp;h=${size * 2}&amp;fit=cover" width="${size}" height="${size}" alt="${esc(alt)}" loading="lazy" decoding="async">` : "";

const itemLabel = (i: Item): string =>
  i.ref.startsWith("pr:") ? `Pull request #${i.number}` : i.ref.startsWith("issue:") ? `Issue #${i.number}` : i.ref.startsWith("release:") ? `Release ${i.ref.slice(8)}` : `Commit ${i.ref.slice(7)}`;

const sourceLine = (i: Item): string =>
  `<p class="source"><a href="${esc(safeUrl(i.url))}">${esc(itemLabel(i))}</a> by @${esc(i.author)}: ${esc(i.title)}</p>`;

/** A reader's "this one matters" mark on a story. The count is the whole record. */
const clipButton = (i: Item, clips: Map<string, number>): string =>
  `<p class="clipline"><button type="button" class="clip" data-clip="${esc(i.ref)}">Clip this story</button> <span class="clipcount" data-count="${clips.get(i.ref) ?? 0}">${clips.get(i.ref) ? `Clipped ${plural(clips.get(i.ref)!, "time")}` : ""}</span></p>`;

const delta = (d: number | undefined): string =>
  d === undefined ? "" : d === 0 ? `<span class="delta" title="No change since the previous edition">=</span>` : `<span class="delta ${d > 0 ? "up" : "down"}" title="Since the previous edition">${d > 0 ? "▲" : "▼"} ${n(Math.abs(d))}</span>`;

// ---------- the almanac: trends drawn from the archive ----------

/** A tiny line chart. Values are plotted oldest to newest; the last point is marked. */
export function spark(values: (number | null)[], label: string): string {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return "";
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1]));
  const x = (i: number) => (values.length === 1 ? 0 : (i / (values.length - 1)) * 96 + 2);
  const y = (v: number) => (hi === lo ? 10 : 18 - ((v - lo) / (hi - lo)) * 16);
  const last = pts[pts.length - 1]!;
  return `<svg class="spark" viewBox="0 0 100 20" width="100" height="20" role="img" aria-label="${esc(label)}"><polyline points="${pts.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")}"/><circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[1]).toFixed(1)}" r="2.2"/></svg>`;
}

function almanac(trend: TrendPoint[]): string {
  if (trend.length < 2) return "";
  const row = (name: string, values: (number | null)[], show: (v: number) => string) => {
    const latest = [...values].reverse().find((v) => v !== null);
    const chart = spark(values, `${name} over the last ${trend.length} editions`);
    return chart && latest !== undefined && latest !== null ? `<tr><th scope="row">${name}</th><td>${chart}</td><td>${show(latest)}</td></tr>` : "";
  };
  const rows = [
    row("Merged per edition", trend.map((t) => t.merged), n),
    row("Commits per edition", trend.map((t) => t.commits), n),
    row("CI pass rate", trend.map((t) => t.pass), (v) => `${Math.round(v * 100)}%`),
    row("Open issues and pulls", trend.map((t) => t.open), n),
    row("Stars", trend.map((t) => t.stars), n),
  ].join("");
  return rows ? `<section class="almanac"><h2>The almanac, last ${trend.length} editions</h2><table>${rows}</table></section>` : "";
}

// ---------- the edition ----------

function column(title: string, cls: string, list: Entry[], index: Map<string, Item>, render: (e: Entry, i: Item) => string): string {
  const rows = list.map((e) => { const i = index.get(e.ref); return i ? render(e, i) : ""; }).join("");
  return rows ? `<section class="col ${cls}"><h2>${title}</h2>${rows}</section>` : "";
}

const PROVIDER_NAME = { anthropic: "Anthropic", openai: "OpenAI", gemini: "Google Gemini", wire: "Nobody" };
const DESK_NAME = { front: "Front page", bulletin: "Classifieds, notices and obituaries", opinion: "Weather and opinion" };

function colophon(press: Byline[], cost: number): string {
  const rows = press.map((b) => `<tr>
    <th scope="row">${DESK_NAME[b.desk]}</th>
    <td>${b.provider === "wire" ? "Wire copy. No model was reachable, so the facts ran unedited." : `${esc(b.model)} <span class="muted">(${PROVIDER_NAME[b.provider]}${b.covering ? ", covering for a desk that did not file" : ""})</span>`}</td>
    <td class="num">${b.provider === "wire" ? "" : `${n(b.tokensIn)} in, ${n(b.tokensOut)} out`}</td>
    <td class="num">${b.provider === "wire" ? "" : `${fmtCredits(b.usd)} credits`}</td>
  </tr>`).join("");
  return `<section class="colophon" id="colophon">
  <h2>How this edition was made</h2>
  <p>Every number and link comes from the GitHub API. The prose was written once, by three desks working at the same time, each staffed by a different model provider through <strong>Netlify AI Gateway</strong> with no API keys. The finished edition is filed in <strong>Netlify Database</strong>, so every reader after the first gets it from the archive.</p>
  ${rows ? `<table><thead><tr><th scope="col">Desk</th><th scope="col">Written by</th><th scope="col" class="num">Tokens</th><th scope="col" class="num">Cost</th></tr></thead><tbody>${rows}</tbody>
  <tfoot><tr><th scope="row" colspan="3">This edition</th><td class="num">${fmtCredits(cost)} credits</td></tr></tfoot></table>` : `<p>Nothing happened, so no desk was called and this edition cost nothing to write.</p>`}
</section>`;
}

export function editionBody(desk: Desk, e: Edition, nav: { prev: string | null; next: string | null }, isToday: boolean, trend: TrendPoint[] = [], origin = "", clips: Map<string, number> = new Map(), letters: Letter[] = []): string {
  const f: Facts = e.facts, c: Copy = e.copy;
  const index = refIndex(f);
  const base = `/${desk.owner}/${desk.repo}`;
  const wx = weatherOf(f.ci);
  const passRate = f.ci.passRate === null ? "No runs finished" : `${Math.round(f.ci.passRate * 100)}% of ${plural(f.ci.total, "run")} passed`;
  const period = f.window.slow ? `A slow week: covering the last ${Math.round(f.window.hours / 24)} days` : `Covering the last ${f.window.hours} hours`;

  const lead = c.lead && index.get(c.lead.ref);
  const leadHtml = c.lead && lead
    ? `<article class="lead">
    <h1>${esc(c.lead.headline)}</h1>
    ${c.lead.deck ? `<p class="deck">${esc(c.lead.deck)}</p>` : ""}
    <div class="lead-body">
      ${lead.avatar ? `<figure class="halftone"><span class="ht">${avatar(lead.avatar, 132, "")}</span><figcaption>@${esc(lead.author)}${lead.firstTimer ? ", in a first contribution" : ""}</figcaption></figure>` : ""}
      ${c.lead.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
    </div>
    ${sourceLine(lead)}
    ${clipButton(lead, clips)}
    ${lead.size ? `<p class="size"><span class="add">+${n(lead.size.additions)}</span> <span class="del">−${n(lead.size.deletions)}</span> across ${plural(lead.size.files, "file")}${lead.comments ? `, ${plural(lead.comments, "comment")}` : ""}</p>` : ""}
  </article>`
    : `<article class="lead quiet">
    <h1>A quiet day at ${esc(desk.owner)}/${esc(desk.repo)}</h1>
    <p class="deck">Nothing was merged, released or fixed in the last ${f.window.hours} hours. No news is good news.</p>
  </article>`;

  const d = f.deltas ?? undefined;
  const ticker = `<section class="ticker"><h2>The ticker</h2><table>
    <tr><th scope="row">Stars</th><td>${n(f.repo.stars)}</td><td>${delta(d?.stars)}</td></tr>
    <tr><th scope="row">Forks</th><td>${n(f.repo.forks)}</td><td>${delta(d?.forks)}</td></tr>
    <tr><th scope="row">Open issues and pulls</th><td>${n(f.repo.openIssues)}</td><td>${delta(d?.openIssues)}</td></tr>
    <tr><th scope="row">Commits</th><td>${n(f.commits.count)}</td><td></td></tr>
    <tr><th scope="row">Pull requests merged</th><td>${n(f.merged.length)}</td><td></td></tr>
    <tr><th scope="row">Issues opened</th><td>${n(f.opened.length)}</td><td></td></tr>
    <tr><th scope="row">Issues fixed</th><td>${n(f.fixed.length)}</td><td></td></tr>
  </table></section>`;

  const weatherBox = `<section class="weatherbox wx-${wx}"><h2>CI weather</h2>
    <div class="wx-row">${weatherIcon(wx)}<p class="wx-head">${esc(c.weather.headline)}</p></div>
    <p>${esc(c.weather.forecast)}</p>
    ${f.ci.total ? `<p class="meter"><svg viewBox="0 0 100 4" preserveAspectRatio="none" role="img" aria-label="${f.ci.success} passed, ${f.ci.failure} failed"><rect class="ok" width="${(f.ci.passRate ?? 0) * 100}" height="4"/><rect class="bad" x="${(f.ci.passRate ?? 0) * 100}" width="${100 - (f.ci.passRate ?? 0) * 100}" height="4"/></svg></p><p class="muted">${n(f.ci.success)} passed, ${n(f.ci.failure)} failed</p>` : ""}
  </section>`;

  const desk_staff = f.commits.authors.length
    ? `<section class="staff"><h2>Who filed commits</h2><ul>${f.commits.authors.map((a) => `<li>${avatar(a.avatar, 28)}<span>@${esc(a.login)}</span><b>${n(a.count)}</b></li>`).join("")}</ul></section>`
    : "";

  const stories = c.stories.map((s) => { const i = index.get(s.ref); return i ? `<article class="story"><h3>${esc(s.headline)}</h3><p>${esc(s.body)}</p>${sourceLine(i)}${clipButton(i, clips)}</article>` : ""; }).join("");

  const shipping = column("Shipping news", "shipping", c.shipping, index, (en, i) => `<article class="ship"><h3><a href="${esc(safeUrl(i.url))}">${esc(i.title)}</a></h3><p>${esc(en.text)}</p></article>`);

  const backpage = [
    column("Seeking review", "classifieds", c.classifieds, index, (en, i) => `<article class="ad"><p>${esc(en.text)}</p><p class="source"><a href="${esc(safeUrl(i.url))}">${esc(itemLabel(i))}</a>, opened ${esc(shortDate(i.at))} by @${esc(i.author)}</p></article>`),
    column("Notices", "notices", c.notices, index, (en, i) => `<article class="notice"><p>${esc(en.text)}</p><p class="source"><a href="${esc(safeUrl(i.url))}">${esc(itemLabel(i))}</a> from @${esc(i.author)}</p></article>`),
    column("Obituaries", "obituaries", c.obituaries, index, (en, i) => `<article class="obit"><h3>${esc(i.title)}</h3><p>${esc(en.text)}</p><p class="source"><a href="${esc(safeUrl(i.url))}">${esc(itemLabel(i))}</a> by @${esc(i.author)}</p></article>`),
    column("Corrections", "corrections", c.corrections, index, (en, i) => `<article class="notice"><p>${esc(en.text)}</p><p class="source"><a href="${esc(safeUrl(i.url))}">${esc(itemLabel(i))}</a></p></article>`),
  ].join("");

  const opinion = c.editorial || c.horoscope || f.hot
    ? `<section class="opinion">
    ${c.editorial ? `<article class="editorial"><h2>Opinion</h2><h3>${esc(c.editorial.headline)}</h3><p>${esc(c.editorial.body)}</p></article>` : ""}
    <div class="asides">
      ${f.hot ? `<article><h2>Most discussed</h2><p><a href="${esc(safeUrl(f.hot.url))}">${esc(f.hot.title)}</a></p><p class="muted">${plural(f.hot.comments ?? 0, "comment")} on issue #${f.hot.number}</p></article>` : ""}
      ${c.horoscope ? `<article><h2>Horoscope for whoever is on call</h2><p class="horoscope">${esc(c.horoscope)}</p></article>` : ""}
    </div>
  </section>`
    : "";

  return `${nameplate(
    `${weatherIcon(wx)}<p><strong>${esc(c.weather.headline)}</strong><br>${esc(passRate)}</p>`,
    `<p><strong>${fmtCredits(e.cost_usd)} credits</strong><br>is what this edition <a href="#colophon">cost to write</a></p>`,
  )}
<div class="dateline">
  <span>${esc(longDate(e.edition_date))}</span>
  <span class="deskname">${avatar(desk.avatar_url ?? "", 20)}<a href="https://github.com/${esc(desk.owner)}/${esc(desk.repo)}">${esc(desk.owner)}/${esc(desk.repo)}</a> edition</span>
  <span>No. ${e.issue_no}</span>
</div>
<p class="period">${esc(period)}${isToday ? "" : `. <a href="${base}">Read today's edition</a>`}</p>
<main id="content" data-edition="${esc(desk.owner)}/${esc(desk.repo)}" data-date="${e.edition_date}">
  <div class="front">
    ${leadHtml}
    <aside class="rail">${weatherBox}${ticker}${almanac(trend)}${desk_staff}</aside>
  </div>
  ${stories ? `<section class="stories"><h2>Also merged</h2><div class="story-grid">${stories}</div></section>` : ""}
  ${shipping}
  ${backpage ? `<div class="backpage">${backpage}</div>` : ""}
  ${opinion}
</main>
<nav class="pager" aria-label="Editions">
  ${nav.prev ? `<a rel="prev" href="${base}/${nav.prev}">Previous edition, ${esc(shortDate(nav.prev))}</a>` : "<span></span>"}
  <a href="${base}/archive">Back issues</a>
  <a href="${base}/week">The week in review</a>
  <a href="${base}/feed.xml">RSS</a>
  <a href="${base}/${e.edition_date}.md">Markdown, for agents</a>
  <a href="${base}/${e.edition_date}.json">JSON</a>
  ${nav.next ? `<a rel="next" href="${base}/${nav.next}">Next edition, ${esc(shortDate(nav.next))}</a>` : "<span></span>"}
</nav>
<section class="letters" aria-labelledby="letters-h">
  <h2 id="letters-h">Letters to the editor</h2>
  <dl id="letters-list">${letters.map((l) => `<dt>${esc(l.question)}</dt><dd>${esc(l.answer)}<small>Answered by ${esc(l.model)}, from this edition's facts only</small></dd>`).join("")}</dl>
  ${letters.length >= LETTERS_PER_EDITION ? `<p class="muted">This edition's letters page is full.</p>` : `<form id="letter-form"><label for="letter-q">Ask the newsroom about this edition</label><input id="letter-q" name="question" required minlength="8" maxlength="200" placeholder="Which merge touched the most files?" autocomplete="off"><button type="submit">Send letter</button></form><p class="status" id="letter-status" role="status"></p>`}
</section>
<section class="badge-offer">
  <h2>Put the forecast in your README</h2>
  <p><img src="${base}/badge.svg" alt="CI weather badge for ${esc(desk.owner)}/${esc(desk.repo)}" height="20"> updates with every edition and links your team to the paper.</p>
  <pre><code>[![CI weather](${esc(origin)}${base}/badge.svg)](${esc(origin)}${base})</code></pre>
</section>
${colophon(e.press, e.cost_usd)}
${footer()}`;
}

const footer = () => `<footer class="foot"><p><a href="/">${SITE}</a> is printed on Netlify: prose through AI Gateway, archive in Netlify Database. It reads only public GitHub data. No accounts and no cookies: a clipping is stored as an anonymous count, a letter you send is published with its edition, and your browser alone remembers which stories you clipped.</p></footer>`;

// ---------- printing (no edition yet today) ----------

export function printingBody(owner: string, repo: string, latest: { date: string; headline: string } | null): string {
  return `${nameplate(`<p><strong>Stop press</strong><br>today's edition is being set</p>`, `<p><strong>About 15 seconds</strong><br>then it is in the archive for good</p>`)}
<main id="content" class="pressroom" data-print="${esc(owner)}/${esc(repo)}">
  <h1>Printing today's ${esc(owner)}/${esc(repo)} edition</h1>
  <div class="press" aria-hidden="true">
    <div class="roller"></div><div class="roller"></div>
    <div class="paper"><i></i><i></i><i></i><i></i><i></i><i></i></div>
  </div>
  <p class="status" role="status" aria-live="polite">Collecting pull requests, issues and CI runs from GitHub</p>
  <noscript><p>The press needs JavaScript to start. ${latest ? `Meanwhile, <a href="/${esc(owner)}/${esc(repo)}/${latest.date}">read the latest edition</a>.` : ""}</p></noscript>
  ${latest ? `<p class="muted">Latest edition in the archive: <a href="/${esc(owner)}/${esc(repo)}/${latest.date}">${esc(latest.headline)}</a></p>` : ""}
</main>
${footer()}`;
}

// ---------- newsstand (home) ----------

const SUGGESTED = ["netlify/cli", "withastro/astro", "vitejs/vite", "sveltejs/svelte", "denoland/deno"];

export function homeBody(cards: EditionCard[], totals: { desks: number; editions: number; usd: number }): string {
  const stand = cards.map((c) => `<a class="card" href="/${esc(c.owner)}/${esc(c.repo)}">
    <span class="card-desk">${avatar(c.avatar_url ?? "", 22)}${esc(c.owner)}/${esc(c.repo)}</span>
    <span class="card-head">${esc(c.headline)}</span>
    ${c.deck ? `<span class="card-deck">${esc(c.deck)}</span>` : ""}
    <span class="card-meta">${esc(shortDate(c.edition_date))}, No. ${c.issue_no}</span>
  </a>`).join("");

  return `${nameplate(
    `<p><strong>${plural(totals.desks, "desk")}</strong><br>${plural(totals.editions, "edition")} in the archive</p>`,
    `<p><strong>${fmtCredits(totals.usd)} credits</strong><br>spent writing all of them</p>`,
    true,
  )}
<main id="content">
  <section class="pitch">
    <h2 class="pitch-head">Your repository's morning paper</h2>
    <p class="deck">Name a public GitHub repository. Three AI desks read what happened since yesterday and print one page: the merge that matters on the front, pull requests still waiting for review in the classifieds, CI as the weather.</p>
    <form class="subscribe" action="/go" method="get">
      <label for="repo">Repository</label>
      <div class="field">
        <input id="repo" name="repo" type="text" placeholder="owner/repository" autocomplete="off" autocapitalize="off" spellcheck="false" required pattern="\\s*(https?://github\\.com/)?[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9._-]+/?.*">
        <button type="submit">Print today's edition</button>
      </div>
      <p class="hint">Or start with ${SUGGESTED.map((s) => `<a href="/${s}">${s}</a>`).join(", ")}.</p>
    </form>
  </section>
  ${stand ? `<section class="stand"><h2>On the newsstand</h2><div class="cards">${stand}</div></section>` : ""}
  <section class="making">
    <h2>Who writes it</h2>
    <div class="desks">
      <article><h3>The front page desk</h3><p>Picks the merged pull request that matters most and explains it in two paragraphs. Staffed by Anthropic's Claude.</p></article>
      <article><h3>The bulletin desk</h3><p>Writes want-ads for pull requests waiting on a reviewer, notices for new issues, and obituaries for work closed unmerged. Staffed by OpenAI.</p></article>
      <article><h3>The weather and opinion desk</h3><p>Turns CI results into a forecast and argues one thing the team should look at today. Staffed by Google Gemini.</p></article>
    </div>
    <p class="making-note">All three are called through Netlify AI Gateway with no API keys. If one provider is down, another covers its desk. Desks may only write about facts GitHub reported: anything citing a pull request that does not exist is cut before print. Each edition is written once and kept in Netlify Database, where the back issues stay searchable.</p>
  </section>
</main>
${footer()}`;
}

// ---------- back issues ----------

export function archiveBody(desk: Desk, issues: { edition_date: string; issue_no: number; headline: string; cost_usd: number; excerpt: string | null }[], query: string): string {
  const base = `/${desk.owner}/${desk.repo}`;
  const mark = (s: string) => esc(s).replaceAll("[[", "<mark>").replaceAll("]]", "</mark>");
  const rows = issues.map((i) => `<li>
    <a href="${base}/${i.edition_date}"><span class="when">${esc(longDate(i.edition_date))}</span><span class="what">${esc(i.headline)}</span></a>
    ${i.excerpt ? `<p class="excerpt">${mark(i.excerpt)}</p>` : ""}
    <span class="muted">No. ${i.issue_no}, ${fmtCredits(i.cost_usd)} credits</span>
  </li>`).join("");
  return `${nameplate(`<p><strong>Back issues</strong><br>${esc(desk.owner)}/${esc(desk.repo)}</p>`, `<p><strong>${plural(issues.length, query ? "match" : "edition", query ? "matches" : "editions")}</strong><br>${query ? "for your search" : "in the archive"}</p>`)}
<main id="content" class="archive">
  <h1>${esc(desk.owner)}/${esc(desk.repo)} back issues</h1>
  <form class="subscribe" action="${base}/archive" method="get" role="search">
    <label for="q">Search every edition</label>
    <div class="field"><input id="q" name="q" type="search" value="${esc(query)}" placeholder="a pull request, a person, a word"><button type="submit">Search back issues</button></div>
  </form>
  ${rows ? `<ol class="issues">${rows}</ol>` : `<p class="empty">${query ? `No edition mentions “${esc(query)}”. <a href="${base}/archive">Show all back issues</a>.` : "No editions yet."}</p>`}
  <p><a href="${base}">Today's edition</a></p>
</main>
${footer()}`;
}

// ---------- errors ----------

export function messageBody(heading: string, message: string): string {
  return `${nameplate(`<p><strong>Erratum</strong></p>`, `<p><a href="/">Back to the newsstand</a></p>`)}
<main id="content" class="pressroom"><h1>${esc(heading)}</h1><p class="deck">${esc(message)}</p><p><a href="/">Choose another repository</a></p></main>
${footer()}`;
}

// ---------- feeds ----------

export function rss(desk: Desk, issues: { edition_date: string; headline: string }[], origin: string): string {
  const base = `${origin}/${desk.owner}/${desk.repo}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(SITE)}: ${esc(desk.owner)}/${esc(desk.repo)}</title>
<link>${esc(base)}</link>
<description>${esc(MOTTO)}. A daily edition for ${esc(desk.owner)}/${esc(desk.repo)}.</description>
${issues.slice(0, 30).map((i) => `<item><title>${esc(i.headline)}</title><link>${esc(base)}/${i.edition_date}</link><guid>${esc(base)}/${i.edition_date}</guid><pubDate>${new Date(i.edition_date + "T06:00:00Z").toUTCString()}</pubDate></item>`).join("\n")}
</channel></rss>`;
}

/** The same edition as plain Markdown, for agents and terminals. */
export function markdown(desk: Desk, e: Edition): string {
  const f = e.facts, c = e.copy, index = refIndex(f);
  const link = (ref: string) => { const i = index.get(ref); return i ? ` ([${itemLabel(i)}](${safeUrl(i.url)}))` : ""; };
  const list = (title: string, items: Entry[]) => (items.length ? `\n## ${title}\n\n${items.map((x) => `- ${x.text}${link(x.ref)}`).join("\n")}\n` : "");
  return `# ${SITE}: ${desk.owner}/${desk.repo}

${longDate(e.edition_date)}, No. ${e.issue_no}. Covering the last ${f.window.hours} hours.

${c.lead ? `## ${c.lead.headline}\n\n${c.lead.deck}\n\n${c.lead.paragraphs.join("\n\n")}${link(c.lead.ref)}` : `## A quiet day\n\nNothing was merged, released or fixed.`}
${c.stories.length ? `\n## Also merged\n\n${c.stories.map((s) => `- **${s.headline}.** ${s.body}${link(s.ref)}`).join("\n")}\n` : ""}${list("Shipping news", c.shipping)}${list("Seeking review", c.classifieds)}${list("Notices", c.notices)}${list("Obituaries", c.obituaries)}${list("Corrections", c.corrections)}
## CI weather

${c.weather.headline}. ${c.weather.forecast}
${c.editorial ? `\n## Opinion: ${c.editorial.headline}\n\n${c.editorial.body}\n` : ""}
## The ticker

- Stars: ${f.repo.stars}
- Open issues and pulls: ${f.repo.openIssues}
- Commits: ${f.commits.count}
- Pull requests merged: ${f.merged.length}
- CI: ${f.ci.success} passed, ${f.ci.failure} failed
`;
}

// ---------- the week in review ----------

export function weekBody(desk: Desk, upTo: string, week: { days: WeekDay[]; people: { login: string; commits: number }[] }, wall: Clipping[] = []): string {
  const base = `/${desk.owner}/${desk.repo}`;
  const sum = (pick: (d: WeekDay) => number) => week.days.reduce((total, d) => total + (pick(d) || 0), 0);
  const passed = sum((d) => d.passed), failed = sum((d) => d.failed);
  const busiest = [...week.days].sort((a, b) => b.merged - a.merged)[0];
  const totals: [string, string][] = [
    ["Pull requests merged", n(sum((d) => d.merged))],
    ["Commits", n(sum((d) => d.commits))],
    ["Issues opened", n(sum((d) => d.opened))],
    ["Issues fixed", n(sum((d) => d.fixed))],
    ["CI runs passed", passed + failed ? `${Math.round((passed / (passed + failed)) * 100)}% of ${n(passed + failed)}` : "none ran"],
  ];
  const chronological = [...week.days].reverse();
  return `${nameplate(`<p><strong>The week in review</strong><br>${esc(desk.owner)}/${esc(desk.repo)}</p>`, `<p><strong>${plural(week.days.length, "edition")}</strong><br>in the seven days to ${esc(shortDate(upTo))}</p>`)}
<main id="content" class="archive week">
  <h1>The week at ${esc(desk.owner)}/${esc(desk.repo)}</h1>
  ${week.days.length ? `<p class="deck">${busiest && busiest.merged ? `The busiest day was ${esc(longDate(busiest.date))}, with ${plural(busiest.merged, "merge")}.` : "A week without a merge."} Every figure here is added up from the editions in the archive; nothing was written by a model.</p>
  <div class="week-grid">
    <section><h2>The week in numbers</h2><table class="totals">${totals.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("")}
      <tr><th scope="row">Merges, day by day</th><td>${spark(chronological.map((d) => d.merged), "Merges per day this week") || "one edition so far"}</td></tr></table></section>
    <section><h2>Who filed the most commits</h2>${week.people.length ? `<ol class="people">${week.people.map((p) => `<li><span>@${esc(p.login)}</span><b>${n(p.commits)}</b></li>`).join("")}</ol>` : `<p>No commits this week.</p>`}</section>
  </div>
  ${wall.length ? `<h2>On the newsroom wall: most clipped by readers</h2><ol class="issues">${wall.map((c) => `<li><a href="${esc(safeUrl(c.url))}"><span class="when">${plural(c.clips, "clipping")}</span><span class="what">${esc(c.title)}</span></a><span class="muted">From the <a href="${base}/${c.date}">${esc(shortDate(c.date))} edition</a></span></li>`).join("")}</ol>` : ""}
  <h2>Front pages this week</h2>
  <ol class="issues">${week.days.map((d) => `<li><a href="${base}/${d.date}"><span class="when">${esc(longDate(d.date))}</span><span class="what">${esc(d.headline)}</span></a>${d.deck ? `<p class="excerpt">${esc(d.deck)}</p>` : ""}<span class="muted">${plural(d.merged, "merge")}, ${plural(d.commits, "commit")}</span></li>`).join("")}</ol>`
    : `<p class="empty">No daily editions in the seven days to ${esc(longDate(upTo))} yet. A first edition on a quiet repository covers a whole week on its own page, so it is not added up here; the review fills in from the second daily edition.</p>`}
  <p><a href="${base}">Today's edition</a></p>
</main>
${footer()}`;
}

// ---------- README badge ----------

const BADGE: Record<Weather, [string, string]> = { clear: ["clear", "#2c6a37"], fair: ["fair", "#4d7a2a"], showers: ["showers", "#9a6a00"], storm: ["storm", "#a3271e"], calm: ["calm", "#57534b"] };

/** A shields-style badge with the latest edition's CI forecast. */
export function badge(e: Edition | null): string {
  const wx = e ? weatherOf(e.facts.ci) : "calm";
  const [word, colour] = BADGE[wx];
  const rate = e && e.facts.ci.passRate !== null ? ` ${Math.round(e.facts.ci.passRate * 100)}%` : "";
  const right = e ? `${word}${rate}` : "no edition yet";
  const lw = 78, rw = Math.round(right.length * 6.6) + 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="CI weather: ${esc(right)}"><title>CI weather: ${esc(right)}</title>
<rect width="${lw}" height="20" fill="#1d1b18"/><rect x="${lw}" width="${rw}" height="20" fill="${colour}"/>
<g fill="#fff" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${lw / 2}" y="14">CI weather</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g></svg>`;
}
