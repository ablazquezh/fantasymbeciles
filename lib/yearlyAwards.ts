// Yearly awards ("premios anuales") given on top of league trophies.
//  - pepe:     most card points in the year (yellow x1 + red x2)
//  - nadaplete: did not win ANY trophy that year (no league, pepe, pichichi or bus); computed last
//  - pichichi: most goals scored in the year
//  - bus:      fewest goals conceded in the year
// A year = calendar year of the league's creation. Ties: every tied user gets the award.
// Only users who played ALL the leagues created that year are eligible for that year's awards.

export type AwardKey = "pepe" | "nadaplete" | "pichichi" | "bus";

export interface UserYearStats {
  user_id: number;
  year: number;
  yellow_cards: number;
  red_cards: number;
  goals_favor: number;
  goals_against: number;
  leagues_won: number;
  leagues_played: number;
}

export interface Award {
  award: AwardKey;
  year: number;
  value: number | null; // card points / goals; null for nadaplete
}

// Display order: awards of the same type are grouped together
export const AWARD_ORDER: AwardKey[] = ["pichichi", "bus", "pepe", "nadaplete"];

// Years that count as finished even though they are the current calendar year.
const FINISHED_EXCEPTION_YEARS = [2026];

export const isYearFinished = (year: number, now = new Date()): boolean =>
  year < now.getFullYear() || FINISHED_EXCEPTION_YEARS.includes(year);

// Returns awards per user_id.
// `leaguesPerYear`: how many leagues were created (and played) in each year.
export function computeYearlyAwards(
  stats: UserYearStats[],
  leaguesPerYear: Map<number, number>,
  now = new Date()
): Map<number, Award[]> {
  const result = new Map<number, Award[]>();
  const give = (userId: number, a: Award) => {
    if (!result.has(userId)) result.set(userId, []);
    result.get(userId)!.push(a);
  };

  const years = [...new Set(stats.map((s) => s.year))].filter((y) => isYearFinished(y, now)).sort((a, b) => a - b);

  for (const year of years) {
    const total = leaguesPerYear.get(year) ?? 0;
    const rows = stats.filter((s) => s.year === year && s.leagues_played >= total);
    if (rows.length === 0) continue;

    // Users who won something this year (any award or league): they cannot get the nadaplete.
    const winners = new Set<number>(rows.filter((r) => r.leagues_won > 0).map((r) => r.user_id));

    const best = (award: AwardKey, score: (s: UserYearStats) => number, better: "max" | "min") => {
      const scores = rows.map((r) => ({ r, v: score(r) }));
      const target = better === "max" ? Math.max(...scores.map((x) => x.v)) : Math.min(...scores.map((x) => x.v));
      // A "max" award with 0 (nobody got a card / scored) is not given.
      if (better === "max" && target <= 0) return;
      scores
        .filter((x) => x.v === target)
        .forEach((x) => {
          winners.add(x.r.user_id);
          give(x.r.user_id, { award, year, value: target });
        });
    };

    best("pepe", (s) => s.yellow_cards + 2 * s.red_cards, "max");
    best("pichichi", (s) => s.goals_favor, "max");
    best("bus", (s) => s.goals_against, "min");
    // Computed after all the others
    rows.filter((r) => !winners.has(r.user_id)).forEach((r) => give(r.user_id, { award: "nadaplete", year, value: null }));
  }

  for (const list of result.values()) {
    // Same type together, oldest year first
    list.sort((a, b) => AWARD_ORDER.indexOf(a.award) - AWARD_ORDER.indexOf(b.award) || a.year - b.year);
  }
  return result;
}
