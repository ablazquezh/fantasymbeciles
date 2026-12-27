// Leagues won before this app tracked them ("ligas en blanco y negro"), keyed by lowercase user name.
export const LEGACY_LEAGUES_WON: Record<string, number> = {
  spartan: 2,
  zetunio: 3,
  javi4511: 1,
  alosero13: 1,
};

export const legacyLeaguesFor = (userName: string): number =>
  LEGACY_LEAGUES_WON[String(userName).toLowerCase()] ?? 0;
