import { NextApiRequest, NextApiResponse } from "next";
import { PrismaClient } from "@prisma/client";
import { legacyLeaguesFor } from "@/lib/legacyLeagues";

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

    const byUser = new Map<number, { user_id: number; user_name: string; legacy: number; trophies: { league_id: number; league_name: string; created_at: string }[] }>();
    for (const r of rows) {
      const uid = Number(r.user_id);
      if (!byUser.has(uid)) {
        byUser.set(uid, { user_id: uid, user_name: r.user_name, legacy: legacyLeaguesFor(r.user_name), trophies: [] });
      }
      if (r.league_id != null && r.created_at) {
        byUser.get(uid)!.trophies.push({
          league_id: Number(r.league_id),
          league_name: (r.league_name ?? "").trim(),
          created_at: new Date(r.created_at).toISOString(),
        });
      }
    }

    // Most trophies first
    const result = [...byUser.values()].sort(
      (a, b) => b.legacy + b.trophies.length - (a.legacy + a.trophies.length)
    );
    res.status(200).json(result);
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
}
