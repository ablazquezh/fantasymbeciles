import { NextApiRequest, NextApiResponse } from "next";
import { PrismaClient } from "@prisma/client";
import { legacyLeaguesFor } from "@/lib/legacyLeagues";
import { Award, computeYearlyAwards, UserYearStats } from "@/lib/yearlyAwards";

const prisma = new PrismaClient();

// Trophy cabinet data: one entry per user with the leagues they won.
// `legacy` = number of pre-app "blanco y negro" leagues (no name/date); `trophies` = registered leagues, oldest first.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const leagueType = typeof req.query.leagueType === "string" ? req.query.leagueType : "raw";

  try {
    const rows = await prisma.$queryRaw<
      { user_id: number; user_name: string; league_id: number | null; league_name: string | null; created_at: Date | null }[]
    >`
      SELECT u.ID AS user_id, u.user_name, r.league_id, r.league_name, r.created_at
      FROM users u
      LEFT JOIN user_league_results r
        ON r.user_id = u.ID AND r.is_champion = 1 AND r.league_type = ${leagueType}
      ORDER BY u.ID, r.created_at`;

    const byUser = new Map<number, { user_id: number; user_name: string; legacy: number; trophies: { league_id: number; league_name: string; created_at: string }[]; awards: Award[] }>();
    for (const r of rows) {
      const uid = Number(r.user_id);
      if (!byUser.has(uid)) {
        byUser.set(uid, { user_id: uid, user_name: r.user_name, legacy: legacyLeaguesFor(r.user_name), trophies: [], awards: [] });
      }
      if (r.league_id != null && r.created_at) {
        byUser.get(uid)!.trophies.push({
          league_id: Number(r.league_id),
          league_name: (r.league_name ?? "").trim(),
          created_at: new Date(r.created_at).toISOString(),
        });
      }
    }

    // Yearly awards (pepe / nadaplete / pichichi / bus)
    const yearStats = (await prisma.$queryRaw<Record<string, any>[]>`
      SELECT user_id, YEAR(created_at) AS year,
             SUM(yellow_cards) AS yellow_cards, SUM(red_cards) AS red_cards,
             SUM(goals_favor) AS goals_favor, SUM(goals_against) AS goals_against,
             SUM(is_champion) AS leagues_won, COUNT(DISTINCT league_id) AS leagues_played
      FROM user_league_results
      WHERE league_type = ${leagueType}
      GROUP BY user_id, YEAR(created_at)`).map((r): UserYearStats => ({
      user_id: Number(r.user_id),
      year: Number(r.year),
      yellow_cards: Number(r.yellow_cards),
      red_cards: Number(r.red_cards),
      goals_favor: Number(r.goals_favor),
      goals_against: Number(r.goals_against),
      leagues_won: Number(r.leagues_won),
      leagues_played: Number(r.leagues_played),
    }));
    const yearTotals = await prisma.$queryRaw<{ year: number; n: number }[]>`
      SELECT YEAR(created_at) AS year, COUNT(DISTINCT league_id) AS n
      FROM user_league_results
      WHERE league_type = ${leagueType}
      GROUP BY YEAR(created_at)`;
    const leaguesPerYear = new Map(yearTotals.map((t) => [Number(t.year), Number(t.n)]));
    const awards = computeYearlyAwards(yearStats, leaguesPerYear);
    for (const u of byUser.values()) u.awards = awards.get(u.user_id) ?? [];

    // Most trophies first
    const result = [...byUser.values()].sort(
      (a, b) => b.legacy + b.trophies.length - (a.legacy + a.trophies.length) || b.awards.length - a.awards.length
    );
    res.status(200).json(result);
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}
