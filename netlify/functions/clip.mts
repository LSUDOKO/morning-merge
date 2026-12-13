// POST /api/clip {"repo":"owner/name","date":"YYYY-MM-DD","ref":"pr:123"}: a reader clips a story.
import type { Config } from "@netlify/functions";
import { refIndex } from "../../src/facts.ts";
import { store } from "../../src/store.ts";
import { isIsoDate, parseRepo } from "../../src/util.ts";

export default async (req: Request) => {
  const body = await req.json().catch(() => null);
  const target = parseRepo(body?.repo);
  if (!target || !isIsoDate(String(body?.date ?? "")) || typeof body?.ref !== "string") return Response.json({ error: "Bad request." }, { status: 400 });
  try {
    const db = store();
    const desk = await db.desk(`${target.owner}/${target.repo}`);
    const edition = desk && (await db.edition(desk.id, body.date));
    // Only stories that are really in that edition can be clipped; title and link come from the stored facts.
    const item = edition && refIndex(edition.facts).get(body.ref);
    if (!edition || !item) return Response.json({ error: "No such story." }, { status: 404 });
    return Response.json({ ok: true, clips: await db.clip(edition.id, item.ref, item.title, item.url) });
  } catch (error) {
    console.error("[clip]", error);
    return Response.json({ error: "Could not save the clipping." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/clip",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 20 },
};
