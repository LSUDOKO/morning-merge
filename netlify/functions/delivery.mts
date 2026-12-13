// Morning delivery: prints today's edition for the desks people read this week, before they wake up.
import type { Config } from "@netlify/functions";
import { printEdition } from "../../src/edition.ts";
import { store } from "../../src/store.ts";
import { isoDate } from "../../src/util.ts";

const ROUND = 4; // desks per morning; printed in parallel to stay inside the 30 second limit for scheduled functions

export default async () => {
  const db = store();
  const now = new Date();
  const round = await db.deliveryRound(isoDate(now), ROUND);
  const results = await Promise.allSettled(round.map((d) => printEdition(db, d.owner, d.repo, now)));
  results.forEach((r, i) => console.log(`[delivery] ${round[i]!.slug}: ${r.status === "fulfilled" ? "printed" : r.reason}`));
};

export const config: Config = {
  schedule: "30 5 * * *", // 05:30 UTC: before the working day in Europe and Asia, late evening in the Americas
};
