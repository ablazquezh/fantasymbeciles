import { NextApiRequest, NextApiResponse } from "next";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Aggregated per-user stats over finished/unfinished leagues of a type.
// `since` (YYYY-MM-DD, optional): only leagues created on or after that date count.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const leagueType = req.query.leagueType as string;
    const since = typeof req.query.since === "string" && /^\d{4}-\d{2}-\d{2}/.test(req.query.since)
      ? req.query.since.slice(0, 10)
      : null;

    try {
      const rows: Record<string, any>[] = since
        ? await prisma.$queryRaw`
            SELECT user_name,
                   SUM(is_champion) AS leagues_won,
                   SUM(points) AS total_points, SUM(matches_played) AS matches_played,
                   SUM(victories) AS victories, SUM(draws) AS draws, SUM(losses) AS losses,
                   SUM(goals_favor) AS goals_favor, SUM(goals_against) AS goals_against,
                   SUM(goal_diff) AS goal_diff,
                   SUM(yellow_cards) AS yellow_cards, SUM(red_cards) AS red_cards
            FROM user_league_results
            WHERE league_type = ${leagueType} AND created_at >= ${since}
            GROUP BY user_id, user_name
            ORDER BY total_points DESC`
        : await prisma.$queryRaw`
            SELECT user_name,
                   SUM(is_champion) AS leagues_won,
                   SUM(points) AS total_points, SUM(matches_played) AS matches_played,
                   SUM(victories) AS victories, SUM(draws) AS draws, SUM(losses) AS losses,
                   SUM(goals_favor) AS goals_favor, SUM(goals_against) AS goals_against,
                   SUM(goal_diff) AS goal_diff,
                   SUM(yellow_cards) AS yellow_cards, SUM(red_cards) AS red_cards
            FROM user_league_results
            WHERE league_type = ${leagueType}
            GROUP BY user_id, user_name
            ORDER BY total_points DESC`;

      // SUM() comes back as BigInt/Decimal: send plain numbers.
      const userHistory = rows.map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "user_name" ? v : Number(v)]))
      );
      res.status(200).json(userHistory);
  } catch (error) {
      console.error("Database error:", error);
      res.status(500).json({ error: "Internal Server Error" });
  }
}
