import { NextApiRequest, NextApiResponse } from "next";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Marks a league as finished and stores its champion.
// - All matches must be played.
// - If a single team has the most points, it is the champion.
// - If several teams tie at the top, `winnerTeamId` (one of the tied teams) is required;
//   otherwise the response is 200 with { needsWinner: true, tiedTeams } so the UI can ask.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const leagueId = Number(req.body?.leagueId);
  const winnerTeamId = req.body?.winnerTeamId != null ? Number(req.body.winnerTeamId) : null;

  if (!Number.isInteger(leagueId)) {
    return res.status(400).json({ error: "leagueId is required" });
  }

  try {
    const league = await prisma.leagues.findUnique({ where: { ID: leagueId } });
    if (!league) return res.status(404).json({ error: "League not found" });
    if (league.finished) return res.status(409).json({ error: "League already finished" });

    const totalMatches = await prisma.matches.count({ where: { league_id_fk: leagueId } });
    const pendingMatches = await prisma.matches.count({ where: { league_id_fk: leagueId, played: { not: true } } });
    if (totalMatches === 0 || pendingMatches > 0) {
      return res.status(400).json({ error: "All matches must be played before finishing the league", pendingMatches });
    }

    const table: { team_id: number; team_name: string; points: bigint | number }[] = await prisma.$queryRaw`
      SELECT team_id, team_name, points FROM league_table WHERE league_id = ${leagueId}
    `;
    const maxPoints = Math.max(...table.map((t) => Number(t.points)));
    const leaders = table.filter((t) => Number(t.points) === maxPoints);

    let champion: number;
    if (leaders.length === 1) {
      champion = leaders[0].team_id;
    } else {
      if (winnerTeamId === null) {
        return res.status(200).json({
          needsWinner: true,
          tiedTeams: leaders.map((t) => ({ team_id: t.team_id, team_name: t.team_name })),
        });
      }
      if (!leaders.some((t) => t.team_id === winnerTeamId)) {
        return res.status(400).json({ error: "winnerTeamId must be one of the teams tied at the top" });
      }
      champion = winnerTeamId;
    }

    await prisma.leagues.update({
      where: { ID: leagueId },
      data: { finished: true, winner_team_id_fk: champion },
    });

    const winner = table.find((t) => t.team_id === champion);
    return res.status(200).json({ finished: true, winnerTeamId: champion, winnerTeamName: winner?.team_name });
  } catch (error) {
    console.error("Finish league error:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}
