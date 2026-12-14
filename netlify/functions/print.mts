// POST /api/print {"repo":"owner/name"}: prints today's edition if nobody has yet.
import type { Config } from "@netlify/functions";
import { PressError, printEdition } from "../../src/edition.ts";
import { store } from "../../src/store.ts";
import { purgeCache } from "@netlify/cache";
import { deskTag, parseRepo } from "../../src/util.ts";

export default async (req: Request) => {
  const body = await req.json().catch(() => null);
  const target = parseRepo(body?.repo);
  if (!target) return Response.json({ error: "Write the repository as owner/repository." }, { status: 400 });
  try {
    const { desk, edition, fresh } = await printEdition(store(), target.owner, target.repo);
    // A new edition changes the desk's pages and the newsstand; drop just those from the CDN.
    if (fresh) await purgeCache({ tags: [deskTag(desk), "newsstand"] }).catch((error) => console.error("[print] purge", error));
    return Response.json({ ok: true, fresh, url: `/${desk.owner}/${desk.repo}`, headline: edition.headline });
  } catch (error) {
    if (error instanceof PressError) return Response.json({ error: error.message }, { status: error.status });
    console.error("[print]", error);
    return Response.json({ error: "The press jammed. Try again in a moment." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/print",
  method: "POST",
  // Printing spends AI credits, so one address may only ask a few times a minute.
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 6 },
};
