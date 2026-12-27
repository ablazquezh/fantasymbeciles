import { NextApiRequest, NextApiResponse } from "next";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Leagues won before this app tracked them ("ligas en blanco y negro"), added to leagues_won.
const LEGACY_LEAGUES_WON: Record<string, number> = {
  spartan: 2,
  zetunio: 3,
  javi4511: 1,
  alosero13: 1,
};

// Aggregated per-user stats over finished/unfinished leagues of a type.
// `since` / `until` (YYYY-MM-DD, optional, inclusive): only leagues created within that range count.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const leagueType = req.query.leagueType as string;
    const parseDate = (v: unknown) =>
      typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
    const since = parseDate(req.query.since);
    const until = parseDate(req.query.until);

    try {
      const rows: Record<string, any>[] = await prisma.$queryRaw`
            SELECT user_name,
                   SUM(is_champion) AS leagues_won,
                   SUM(points) AS total_points, SUM(matches_played) AS matches_played,
                   SUM(victories) AS victories, SUM(draws) AS draws, SUM(losses) AS losses,
                   SUM(goals_favor) AS goals_favor, SUM(goals_against) AS goals_against,
                   SUM(goal_diff) AS goal_diff,
                   SUM(yellow_cards) AS yellow_cards, SUM(red_cards) AS red_cards
            FROM user_league_results
            WHERE league_type = ${leagueType}
              ${since ? Prisma.sql`AND created_at >= ${since}` : Prisma.empty}
              ${until ? Prisma.sql`AND DATE(created_at) <= ${until}` : Prisma.empty}
            GROUP BY user_id, user_name
            ORDER BY total_points DESC`;

      // SUM() comes back as BigInt/Decimal: send plain numbers.
      const userHistory = rows.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "user_name" ? v : Number(v)]))
      );
      // Legacy leagues predate every registered league, so they only count when no `since` filter is set.
      if (!since) {
        for (const u of userHistory) {
          u.leagues_won += LEGACY_LEAGUES_WON[String(u.user_name).toLowerCase()] ?? 0;
        }
      }
      res.status(200).json(userHistory);
  } catch (error) {
      console.error("Database error:", error);
      res.status(500).json({ error: "Internal Server Error" });
  }
}
