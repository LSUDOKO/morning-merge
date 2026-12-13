// The archive: every desk and every edition lives in Netlify Database (Postgres).
import { getDatabase } from "@netlify/database";
import { LETTERS_PER_EDITION } from "./util.ts";
import type { Facts } from "./facts.ts";
import type { Byline, Copy } from "./newsroom.ts";

export interface Desk { id: number; owner: string; repo: string; slug: string; description: string | null; avatar_url: string | null }

export interface Edition {
  id: number;
  desk_id: number;
  edition_date: string; // YYYY-MM-DD
  issue_no: number;
  headline: string;
  facts: Facts;
  copy: Copy;
  press: Byline[];
  cost_usd: number;
  printed_at: string;
}

export interface EditionCard { owner: string; repo: string; avatar_url: string | null; edition_date: string; issue_no: number; headline: string; deck: string | null }

export interface TrendPoint { date: string; merged: number; commits: number; open: number; stars: number; pass: number | null }
export interface WeekDay { date: string; headline: string; deck: string | null; merged: number; opened: number; fixed: number; commits: number; passed: number; failed: number }

export interface Clipping { ref: string; title: string; url: string; clips: number; date: string }

export interface Letter { question: string; answer: string; provider: string; model: string }

type Sql = ReturnType<typeof getDatabase>["sql"];

const EDITION_COLUMNS = `id, desk_id, to_char(edition_date, 'YYYY-MM-DD') AS edition_date, issue_no, headline, facts, copy, press, cost_usd::float8 AS cost_usd, printed_at`;

export function makeStore(sql: Sql) {
  const cols = sql.raw(EDITION_COLUMNS); // a constant, never user input
  return {
    async desk(slug: string): Promise<Desk | null> {
      const [row] = await sql<Desk>`SELECT * FROM desks WHERE slug = ${slug.toLowerCase()}`;
      return row ?? null;
    },

    async openDesk(owner: string, repo: string, description: string, avatar: string): Promise<Desk> {
      const [row] = await sql<Desk>`
        INSERT INTO desks (owner, repo, slug, description, avatar_url)
        VALUES (${owner}, ${repo}, ${`${owner}/${repo}`.toLowerCase()}, ${description}, ${avatar})
        ON CONFLICT (slug) DO UPDATE SET owner = EXCLUDED.owner, repo = EXCLUDED.repo, description = EXCLUDED.description, avatar_url = EXCLUDED.avatar_url
        RETURNING *`;
      return row!;
    },

    async edition(deskId: number, date: string): Promise<Edition | null> {
      const [row] = await sql<Edition>`SELECT ${cols} FROM editions WHERE desk_id = ${deskId} AND edition_date = ${date}`;
      return row ?? null;
    },

    async latest(deskId: number): Promise<Edition | null> {
      const [row] = await sql<Edition>`SELECT ${cols} FROM editions WHERE desk_id = ${deskId} ORDER BY edition_date DESC LIMIT 1`;
      return row ?? null;
    },

    /** Saves an edition. If another request printed the same day first, that edition wins and is returned. */
    async save(deskId: number, date: string, headline: string, facts: Facts, copy: Copy, press: Byline[], costUsd: number, search: string): Promise<Edition> {
      await sql`
        INSERT INTO editions (desk_id, edition_date, issue_no, headline, facts, copy, press, cost_usd, search_text)
        VALUES (${deskId}, ${date}, (SELECT COALESCE(MAX(issue_no), 0) + 1 FROM editions WHERE desk_id = ${deskId}),
                ${headline}, ${JSON.stringify(facts)}::jsonb, ${JSON.stringify(copy)}::jsonb, ${JSON.stringify(press)}::jsonb, ${costUsd}, ${search})
        ON CONFLICT (desk_id, edition_date) DO NOTHING`;
      return (await this.edition(deskId, date))!;
    },

    async neighbours(deskId: number, date: string): Promise<{ prev: string | null; next: string | null }> {
      const [row] = await sql<{ prev: string | null; next: string | null }>`
        SELECT (SELECT to_char(MAX(edition_date), 'YYYY-MM-DD') FROM editions WHERE desk_id = ${deskId} AND edition_date < ${date}) AS prev,
               (SELECT to_char(MIN(edition_date), 'YYYY-MM-DD') FROM editions WHERE desk_id = ${deskId} AND edition_date > ${date}) AS next`;
      return row ?? { prev: null, next: null };
    },

    /** Back issues, newest first. With a query, full-text search over everything the desks wrote. */
    async backIssues(deskId: number, query = ""): Promise<{ edition_date: string; issue_no: number; headline: string; cost_usd: number; excerpt: string | null }[]> {
      if (query.trim())
        return sql`
          SELECT to_char(edition_date, 'YYYY-MM-DD') AS edition_date, issue_no, headline, cost_usd::float8 AS cost_usd,
                 ts_headline('english', search_text, q, 'MaxWords=24, MinWords=10, StartSel=[[, StopSel=]]') AS excerpt
          FROM editions, websearch_to_tsquery('english', ${query}) q
          WHERE desk_id = ${deskId} AND tsv @@ q
          ORDER BY ts_rank(tsv, q) DESC, edition_date DESC LIMIT 60`;
      return sql`
        SELECT to_char(edition_date, 'YYYY-MM-DD') AS edition_date, issue_no, headline, cost_usd::float8 AS cost_usd, NULL AS excerpt
        FROM editions WHERE desk_id = ${deskId} ORDER BY edition_date DESC LIMIT 120`;
    },

    /** The newest edition of every desk, most recently printed first. */
    async newsstand(limit = 12): Promise<EditionCard[]> {
      return sql<EditionCard>`
        SELECT * FROM (
          SELECT DISTINCT ON (d.id) d.owner, d.repo, d.avatar_url, to_char(e.edition_date, 'YYYY-MM-DD') AS edition_date,
                 e.issue_no, e.headline, e.copy->'lead'->>'deck' AS deck, e.printed_at
          FROM editions e JOIN desks d ON d.id = e.desk_id
          ORDER BY d.id, e.edition_date DESC
        ) latest ORDER BY printed_at DESC LIMIT ${limit}`;
    },

    async printedSince(hours: number): Promise<number> {
      const [row] = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM editions WHERE printed_at > NOW() - make_interval(hours => ${hours})`;
      return row?.n ?? 0;
    },

    async circulation(): Promise<{ desks: number; editions: number; usd: number }> {
      const [row] = await sql<{ desks: number; editions: number; usd: number }>`
        SELECT (SELECT COUNT(*)::int FROM desks) AS desks, COUNT(*)::int AS editions, COALESCE(SUM(cost_usd), 0)::float8 AS usd FROM editions`;
      return row ?? { desks: 0, editions: 0, usd: 0 };
    },

    /** One row per edition, oldest first: the numbers behind the almanac's sparklines. */
    async trend(deskId: number, upTo: string, editions = 14): Promise<TrendPoint[]> {
      const rows = await sql<TrendPoint>`
        SELECT to_char(edition_date, 'YYYY-MM-DD') AS date,
               COALESCE(jsonb_array_length(facts->'merged'), 0)::int AS merged,
               COALESCE((facts->'commits'->>'count')::int, 0) AS commits,
               (facts->'repo'->>'openIssues')::int AS open,
               (facts->'repo'->>'stars')::int AS stars,
               (facts->'ci'->>'passRate')::float8 AS pass
        FROM editions WHERE desk_id = ${deskId} AND edition_date <= ${upTo}
        ORDER BY edition_date DESC LIMIT ${editions}`;
      return rows.reverse();
    },

    /** The seven days ending on a date, added up in SQL from each edition's stored facts. */
    async week(deskId: number, upTo: string): Promise<{ days: WeekDay[]; people: { login: string; commits: number }[] }> {
      const days = await sql<WeekDay>`
        SELECT to_char(edition_date, 'YYYY-MM-DD') AS date, headline, copy->'lead'->>'deck' AS deck,
               COALESCE(jsonb_array_length(facts->'merged'), 0)::int AS merged, COALESCE(jsonb_array_length(facts->'opened'), 0)::int AS opened,
               COALESCE(jsonb_array_length(facts->'fixed'), 0)::int AS fixed, COALESCE((facts->'commits'->>'count')::int, 0) AS commits,
               COALESCE((facts->'ci'->>'success')::int, 0) AS passed, COALESCE((facts->'ci'->>'failure')::int, 0) AS failed
        FROM editions WHERE desk_id = ${deskId} AND edition_date <= ${upTo} AND edition_date > ${upTo}::date - 7
          AND (facts->'window'->>'slow')::boolean IS NOT TRUE
        ORDER BY edition_date DESC`;
      const people = await sql<{ login: string; commits: number }>`
        SELECT a->>'login' AS login, COALESCE(SUM((a->>'count')::int), 0)::int AS commits
        FROM editions, jsonb_array_elements(facts->'commits'->'authors') a
        WHERE desk_id = ${deskId} AND edition_date <= ${upTo} AND edition_date > ${upTo}::date - 7
          AND (facts->'window'->>'slow')::boolean IS NOT TRUE
        GROUP BY 1 ORDER BY 2 DESC LIMIT 8`;
      return { days, people };
    },

    /** Adds one clipping to a story and returns the new total. */
    async clip(editionId: number, ref: string, title: string, url: string): Promise<number> {
      const [row] = await sql<{ clips: number }>`
        INSERT INTO clippings (edition_id, ref, title, url, clips) VALUES (${editionId}, ${ref}, ${title}, ${url}, 1)
        ON CONFLICT (edition_id, ref) DO UPDATE SET clips = clippings.clips + 1 RETURNING clips`;
      return row?.clips ?? 0;
    },

    async clips(editionId: number): Promise<Map<string, number>> {
      const rows = await sql<{ ref: string; clips: number }>`SELECT ref, clips FROM clippings WHERE edition_id = ${editionId}`;
      return new Map(rows.map((r) => [r.ref, r.clips]));
    },

    /** The most clipped stories of the seven days ending on a date. */
    async wall(deskId: number, upTo: string): Promise<Clipping[]> {
      return sql<Clipping>`
        SELECT c.ref, c.title, c.url, c.clips, to_char(e.edition_date, 'YYYY-MM-DD') AS date
        FROM clippings c JOIN editions e ON e.id = c.edition_id
        WHERE e.desk_id = ${deskId} AND e.edition_date <= ${upTo} AND e.edition_date > ${upTo}::date - 7
        ORDER BY c.clips DESC, e.edition_date DESC LIMIT 8`;
    },

    /** Takes one of the edition's five letter slots before any model is called. Null when the page is full. */
    async reserveLetter(editionId: number, question: string): Promise<number | null> {
      // A reservation whose answer never arrived (the function died mid-call) gives its slot back.
      await sql`DELETE FROM letters WHERE edition_id = ${editionId} AND answer = '' AND asked_at < now() - interval '2 minutes'`;
      // Two readers can pick the same free slot; the unique constraint lets one through and the other tries the next.
      for (let attempt = 0; attempt < LETTERS_PER_EDITION; attempt++) {
        const [row] = await sql<{ id: number }>`
          INSERT INTO letters (edition_id, slot, question)
          SELECT ${editionId}, s, ${question} FROM generate_series(1, ${LETTERS_PER_EDITION}) s
          WHERE NOT EXISTS (SELECT 1 FROM letters WHERE edition_id = ${editionId} AND slot = s)
          ORDER BY s LIMIT 1
          ON CONFLICT (edition_id, slot) DO NOTHING RETURNING id`;
        if (row) return row.id;
      }
      return null;
    },

    async fileLetter(id: number, answer: string, provider: string, model: string, costUsd: number): Promise<void> {
      await sql`UPDATE letters SET answer = ${answer}, provider = ${provider}, model = ${model}, cost_usd = ${costUsd} WHERE id = ${id}`;
    },

    async dropLetter(id: number): Promise<void> {
      await sql`DELETE FROM letters WHERE id = ${id}`;
    },

    /** Answered letters that the owner has not hidden. */
    async letters(editionId: number): Promise<Letter[]> {
      return sql<Letter>`SELECT question, answer, provider, model FROM letters WHERE edition_id = ${editionId} AND answer <> '' AND NOT hidden ORDER BY slot`;
    },

    /** Desks that were read this week and have no edition for the given day yet: the morning delivery round. */
    async deliveryRound(date: string, limit: number): Promise<Desk[]> {
      return sql<Desk>`
        SELECT d.* FROM desks d JOIN editions e ON e.desk_id = d.id
        WHERE e.printed_at > NOW() - INTERVAL '7 days'
          AND NOT EXISTS (SELECT 1 FROM editions t WHERE t.desk_id = d.id AND t.edition_date = ${date})
        GROUP BY d.id ORDER BY COUNT(*) DESC, MAX(e.printed_at) DESC LIMIT ${limit}`;
    },
  };
}

export type Store = ReturnType<typeof makeStore>;

let shared: Store | undefined;
/** The connection is configured by Netlify: production, a deploy preview's branch, or the local dev database. */
export const store = (): Store => (shared ??= makeStore(getDatabase().sql));
