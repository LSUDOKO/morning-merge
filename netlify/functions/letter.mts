// POST /api/letter {"repo":"owner/name","date":"YYYY-MM-DD","question":"..."}: a reader writes to the editor.
import type { Config } from "@netlify/functions";
import { answerLetter } from "../../src/newsroom.ts";
import { store } from "../../src/store.ts";
import { LETTERS_PER_EDITION, isIsoDate, parseRepo } from "../../src/util.ts";

export default async (req: Request) => {
  const body = await req.json().catch(() => null);
  const target = parseRepo(body?.repo);
  const question = typeof body?.question === "string" ? body.question.replace(/\s+/g, " ").trim() : "";
  if (!target || !isIsoDate(String(body?.date ?? ""))) return Response.json({ error: "Bad request." }, { status: 400 });
  if (question.length < 8 || question.length > 200) return Response.json({ error: "Write a question between 8 and 200 characters." }, { status: 400 });
  try {
    const db = store();
    const desk = await db.desk(`${target.owner}/${target.repo}`);
    const edition = desk && (await db.edition(desk.id, body.date));
    if (!edition) return Response.json({ error: "No such edition." }, { status: 404 });
    if ((await db.letters(edition.id)).length >= LETTERS_PER_EDITION) return Response.json({ error: `The letters page for this edition is full (${LETTERS_PER_EDITION} letters).` }, { status: 429 });
    const reply = await answerLetter(edition.facts, question);
    if (!reply) return Response.json({ error: "The letters desk is closed right now. Try again later." }, { status: 503 });
    await db.letter(edition.id, question, reply.answer, reply.provider, reply.model, reply.costUsd);
    return Response.json({ ok: true, question, answer: reply.answer, provider: reply.provider, model: reply.model });
  } catch (error) {
    console.error("[letter]", error);
    return Response.json({ error: "The letter was lost in the post. Try again." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/letter",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 3 },
};
