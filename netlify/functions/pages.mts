// Renders every page of the paper from the archive in Netlify Database.
import type { Config, Context } from "@netlify/functions";
import { archiveBody, badge, editionBody, homeBody, markdown, messageBody, page, printingBody, rss, weekBody } from "../../src/render.ts";
import { store } from "../../src/store.ts";
import { deskTag, isIsoDate, isoDate, parseRepo } from "../../src/util.ts";

const html = (body: string, status = 200, cdnSeconds = 0, tags: string[] = []) =>
  new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": cdnSeconds ? "public, max-age=0, must-revalidate" : "no-store",
      ...(cdnSeconds ? { "netlify-cdn-cache-control": `public, durable, s-maxage=${cdnSeconds}${cdnSeconds > 30 ? `, stale-while-revalidate=${cdnSeconds * 4}` : ""}` } : {}),
      // Printing an edition purges these tags, so the CDN can hold pages much longer than they change.
      ...(cdnSeconds && tags.length ? { "netlify-cache-tag": tags.join(",") } : {}),
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "content-security-policy": "default-src 'self'; img-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  });

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const origin = url.origin;
  const notFound = (heading: string, message: string) =>
    html(page({ title: `${heading} | The Morning Merge`, description: message, path: url.pathname, origin, body: messageBody(heading, message), noindex: true }), 404);

  try {
    const db = store();

    if (url.pathname === "/") {
      const [cards, totals] = await Promise.all([db.newsstand(12), db.circulation()]);
      return html(page({ title: "The Morning Merge: your repository's morning paper", description: "A daily newspaper for any public GitHub repository, written by three AI desks through Netlify AI Gateway and archived in Netlify Database.", path: "/", origin, body: homeBody(cards, totals) }), 200, 3600, ["newsstand"]);
    }

    if (url.pathname === "/go") {
      const target = parseRepo(url.searchParams.get("repo"));
      return target ? Response.redirect(`${origin}/${target.owner}/${target.repo}`, 303) : notFound("That is not a repository", "Write it as owner/repository, for example netlify/cli.");
    }

    const { owner = "", repo = "", third = "" } = context.params;
    const target = parseRepo(`${owner}/${repo}`);
    if (!target) return notFound("No such page", "The paper has no page at this address.");
    const desk = await db.desk(`${target.owner}/${target.repo}`);
    const today = isoDate(new Date());

    if (!third) {
      const edition = desk && (await db.edition(desk.id, today));
      if (desk && edition) {
        const [nav, trend, clips, letters] = await Promise.all([db.neighbours(desk.id, today), db.trend(desk.id, today), db.clips(edition.id), db.letters(edition.id)]);
        return html(page({ title: `${edition.headline} | ${desk.owner}/${desk.repo} | The Morning Merge`, description: edition.copy.lead?.deck || `Today's edition for ${desk.owner}/${desk.repo}.`, path: `/${desk.owner}/${desk.repo}`, origin, feed: `/${desk.owner}/${desk.repo}/feed.xml`, body: editionBody(desk, edition, nav, true, trend, origin, clips, letters) }), 200, 30, [deskTag(desk)]);
      }
      // No edition yet today: this page asks the press to print one, then reloads.
      const latest = desk && (await db.latest(desk.id));
      return html(page({ title: `Printing ${target.owner}/${target.repo} | The Morning Merge`, description: "Today's edition is being printed.", path: url.pathname, origin, noindex: true, body: printingBody(target.owner, target.repo, latest ? { date: latest.edition_date, headline: latest.headline } : null) }));
    }

    if (third === "badge.svg") {
      const latest = desk && (await db.latest(desk.id));
      return new Response(badge(latest ?? null), { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300", "netlify-cdn-cache-control": "public, s-maxage=600" } });
    }

    if (!desk) return notFound("No desk here yet", `The paper has not covered ${target.owner}/${target.repo}. Open /${target.owner}/${target.repo} to print its first edition.`);
    const base = `/${desk.owner}/${desk.repo}`;

    if (third === "archive") {
      const query = (url.searchParams.get("q") ?? "").slice(0, 100);
      const issues = await db.backIssues(desk.id, query);
      return html(page({ title: `${desk.owner}/${desk.repo} back issues | The Morning Merge`, description: `Every edition printed for ${desk.owner}/${desk.repo}.`, path: `${base}/archive`, origin, noindex: Boolean(query), body: archiveBody(desk, issues, query) }), 200, query ? 0 : 3600, [deskTag(desk)]);
    }

    if (third === "week") {
      const [week, wall] = await Promise.all([db.week(desk.id, today), db.wall(desk.id, today)]);
      return html(page({ title: `The week at ${desk.owner}/${desk.repo} | The Morning Merge`, description: `Seven days of ${desk.owner}/${desk.repo}, added up from the archive.`, path: `${base}/week`, origin, body: weekBody(desk, today, week, wall) }), 200, 3600, [deskTag(desk)]);
    }

    if (third === "feed.xml") {
      const issues = await db.backIssues(desk.id);
      return new Response(rss(desk, issues, origin), { headers: { "content-type": "application/rss+xml; charset=utf-8", "netlify-cdn-cache-control": "public, s-maxage=300" } });
    }

    const wantsMarkdown = third.endsWith(".md"), wantsJson = third.endsWith(".json");
    const date = wantsMarkdown ? third.slice(0, -3) : wantsJson ? third.slice(0, -5) : third;
    if (!isIsoDate(date)) return notFound("No such page", "The paper has no page at this address.");
    const edition = await db.edition(desk.id, date);
    if (!edition) return notFound("No edition that day", `Nothing was printed for ${desk.owner}/${desk.repo} on ${date}.`);
    if (wantsMarkdown) return new Response(markdown(desk, edition), { headers: { "content-type": "text/markdown; charset=utf-8", "netlify-cdn-cache-control": "public, s-maxage=600" } });
    if (wantsJson) return Response.json({ repository: `${desk.owner}/${desk.repo}`, date: edition.edition_date, issue: edition.issue_no, headline: edition.headline, copy: edition.copy, facts: edition.facts, press: edition.press, costUsd: edition.cost_usd }, { headers: { "netlify-cdn-cache-control": "public, s-maxage=600" } });
    const [nav, trend, clips, letters] = await Promise.all([db.neighbours(desk.id, date), db.trend(desk.id, date), db.clips(edition.id), db.letters(edition.id)]);
    return html(page({ title: `${edition.headline} | ${desk.owner}/${desk.repo} | The Morning Merge`, description: edition.copy.lead?.deck || `The ${date} edition for ${desk.owner}/${desk.repo}.`, path: `${base}/${date}`, origin, feed: `${base}/feed.xml`, body: editionBody(desk, edition, nav, date === today, trend, origin, clips, letters) }), 200, 30);
  } catch (error) {
    console.error("[pages]", error);
    return html(page({ title: "The press jammed | The Morning Merge", description: "Something went wrong.", path: url.pathname, origin, noindex: true, body: messageBody("The press jammed", "The archive could not be read just now. Reload in a moment.") }), 500);
  }
};

export const config: Config = {
  path: ["/", "/go", "/:owner/:repo", "/:owner/:repo/:third"],
  excludedPath: ["/api/*", "/.netlify/*"],
  preferStatic: true,
  method: "GET",
};
