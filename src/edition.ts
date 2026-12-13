// Printing: gather the facts, let the desks write, file the edition in the archive.
import { GitHubError, fetchRepo, gatherFacts } from "./github.ts";
import { type Ask, type Catalogue, type Deltas, type Provider, searchText, writeEdition } from "./newsroom.ts";
import type { Desk, Edition, Store } from "./store.ts";
import { isoDate } from "./util.ts";

/** Most editions the press prints in any 24 hours, across all desks. Keeps a free plan's credits safe. */
export const PRESS_RUN = Number(process.env.PRESS_RUN_LIMIT) || 60;

export class PressError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface Newsroom { ask?: Ask; staffed?: (p: Provider) => boolean; catalogue?: Catalogue | null }

/** Returns today's edition for a repository, printing it first if nobody has yet. */
export async function printEdition(db: Store, owner: string, repo: string, now = new Date(), newsroom: Newsroom = {}): Promise<{ desk: Desk; edition: Edition; fresh: boolean }> {
  const today = isoDate(now);
  let desk = await db.desk(`${owner}/${repo}`);
  if (desk) {
    const existing = await db.edition(desk.id, today);
    if (existing) return { desk, edition: existing, fresh: false };
  }
  if ((await db.printedSince(24)) >= PRESS_RUN) throw new PressError(429, "Today's press run is sold out. Editions already printed stay readable; new ones resume tomorrow.");

  let repoData: any;
  try {
    repoData = await fetchRepo(owner, repo);
  } catch (error) {
    if (error instanceof GitHubError) throw new PressError(error.status, error.message);
    throw new PressError(502, "GitHub did not answer. Try again in a minute.");
  }
  if (repoData.private) throw new PressError(404, "GitHub has no public repository by that name.");
  desk = await db.openDesk(repoData.owner.login, repoData.name, repoData.description ?? "", repoData.owner.avatar_url ?? "");

  const previous = await db.latest(desk.id);
  let facts;
  try {
    facts = await gatherFacts(desk.owner, desk.repo, now, previous?.facts.window.to, repoData);
  } catch (error) {
    throw new PressError(error instanceof GitHubError ? error.status : 502, error instanceof GitHubError ? error.message : "GitHub did not answer. Try again in a minute.");
  }
  const deltas: Deltas | null = previous
    ? { stars: facts.repo.stars - previous.facts.repo.stars, forks: facts.repo.forks - previous.facts.repo.forks, openIssues: facts.repo.openIssues - previous.facts.repo.openIssues }
    : null;
  facts.deltas = deltas;

  const { copy, bylines } = await writeEdition(facts, deltas, newsroom.ask, newsroom.staffed, newsroom.catalogue);
  const headline = copy.lead?.headline ?? `A quiet day at ${desk.owner}/${desk.repo}`;
  const cost = bylines.reduce((sum, b) => sum + b.usd, 0);
  const edition = await db.save(desk.id, today, headline, facts, copy, bylines, cost, searchText(facts, copy));
  return { desk, edition, fresh: true };
}
