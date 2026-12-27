import React, { useCallback, useEffect, useState } from "react";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "framer-motion";
import type { AwardKey } from "@/lib/yearlyAwards";

interface CabinetUser {
  user_id: number;
  user_name: string;
  legacy: number;
  trophies: { league_id: number; league_name: string; created_at: string }[];
  awards: { award: AwardKey; year: number; value: number | null }[];
}

type CabinetItem = { key: string; img: string; alt: string; scale: number; title: React.ReactNode };

const TROPHIES_PER_SHELF = 4;
const MIN_SHELVES = 2;
// Images live in public/static (same folder as the rest of the app images).
const IMG_BASE = "/static";
const IMG_TROPHY = `${IMG_BASE}/trophyroom_trofeo.png`;          // registered league
const IMG_TROPHY_LEGACY = `${IMG_BASE}/trophyroom_trofeobn.png`; // "blanco y negro" league
const IMG_SHELF = `${IMG_BASE}/trophyroom_vitrina.png`;

// Width/height of each (trimmed) image. All trophies are scaled to the same visual area as the
// Pichichi one, keeping proportions: wide images end up shorter, tall ones keep the full height.
const ASPECT = {
  trophy: 208 / 340,
  trophyLegacy: 223 / 340,
  pepe: 358 / 340,
  nadaplete: 228 / 340,
  pichichi: 210 / 340,
  bus: 611 / 340,
};
const REF_ASPECT = ASPECT.pichichi;
const scaleFor = (aspect: number) => Math.sqrt(REF_ASPECT / aspect);

// Yearly awards: image + tooltip texts
const AWARDS: Record<AwardKey, { img: string; scale: number; name: string; desc?: string; unit?: string }> = {
  pepe: { img: `${IMG_BASE}/trophyroom_pepe.png`, scale: scaleFor(ASPECT.pepe), name: "Copa Pepe", desc: "Leñador del año", unit: "puntos leña (rojas x2, amarillas x1)" },
  nadaplete: { img: `${IMG_BASE}/trophyroom_nadaplete.png`, scale: scaleFor(ASPECT.nadaplete), name: "Nadaplete" },
  pichichi: { img: `${IMG_BASE}/trophyroom_pichichi.png`, scale: scaleFor(ASPECT.pichichi), name: "Copa Pichichi", desc: "Máximo goleador del año", unit: "goles" },
  bus: { img: `${IMG_BASE}/trophyroom_bus.png`, scale: scaleFor(ASPECT.bus), name: "Copa Bus", desc: "Menos goles recibidos del año", unit: "goles recibidos" },
};

const toItems = (u: CabinetUser): CabinetItem[] => [
  // Pre-app leagues first: they are the oldest
  ...Array.from({ length: u.legacy }, (_, i) => ({
    key: `legacy-${i}`,
    img: IMG_TROPHY_LEGACY,
    scale: scaleFor(ASPECT.trophyLegacy),
    alt: "Liga en blanco y negro",
    title: <strong>Liga en blanco y negro</strong>,
  })),
  ...u.trophies.map((t) => ({
    key: `league-${t.league_id}`,
    img: IMG_TROPHY,
    scale: scaleFor(ASPECT.trophy),
    alt: "Copa",
    title: (
      <>
        <strong>{t.league_name}</strong>
        <br />
        {new Date(t.created_at).toLocaleDateString("es-ES")}
      </>
    ),
  })),
  // Yearly awards after the league trophies
  ...(u.awards ?? []).map((a) => {
    const def = AWARDS[a.award];
    return {
      key: `award-${a.award}-${a.year}`,
      img: def.img,
      scale: def.scale,
      alt: def.name,
      title: (
        <>
          <strong>
            {def.name} {a.year}
          </strong>
          {def.desc ? (
            <>
              <br />
              {def.desc}
            </>
          ) : null}
          {a.value != null && def.unit ? (
            <>
              <br />
              {a.value} {def.unit}
            </>
          ) : null}
        </>
      ),
    };
  }),
];

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const rows: T[][] = [];
  for (let i = 0; i < arr.length; i += size) rows.push(arr.slice(i, i + size));
  while (rows.length < MIN_SHELVES) rows.push([]);
  return rows;
};

const Cabinet: React.FC<{ user: CabinetUser }> = ({ user }) => {
  const items = toItems(user);
  const shelves = chunk(items, TROPHIES_PER_SHELF);

  // Spotlight that follows the pointer (smoothed with a spring); rests near the top centre.
  const REST_X = 50;
  const REST_Y = 30;
  const mx = useMotionValue(REST_X);
  const my = useMotionValue(REST_Y);
  const sx = useSpring(mx, { stiffness: 120, damping: 22 });
  const sy = useSpring(my, { stiffness: 120, damping: 22 });
  const light = useMotionTemplate`radial-gradient(circle at ${sx}% ${sy}%, rgba(255,214,150,.32) 0%, rgba(255,214,150,.10) 22%, transparent 50%)`;
  const shade = useMotionTemplate`radial-gradient(circle at ${sx}% ${sy}%, transparent 0%, rgba(0,0,0,.42) 90%)`;
  const glassX = useTransform(sx, [0, 100], [-40, 40]); // glass reflection drifts with the light
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  };
  const onLeave = () => {
    mx.set(REST_X);
    my.set(REST_Y);
  };

  return (
    <Box sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
      <Box sx={{ textAlign: "center", mb: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          {user.user_name}
        </Typography>
      </Box>

      {/* Frame + glass */}
      <Box
        sx={{
          position: "relative",
          p: { xs: 1, sm: 1.5 },
          borderRadius: 2,
          background: "linear-gradient(145deg, #4a2f1a, #2b1a0e)",
          boxShadow: "0 8px 20px rgba(0,0,0,.4), inset 0 0 0 2px rgba(255,255,255,.06)",
        }}
      >
        <Box
          sx={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 1,
            px: { xs: 1, sm: 3 },
            pt: 2,
            background: "radial-gradient(ellipse at 50% 0%, #4b3a2c 0%, #231a13 55%, #140f0b 100%)",
            boxShadow: "inset 0 0 40px rgba(0,0,0,.7)",
          }}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
        >
          {shelves.map((row, si) => (
            <Box key={si} sx={{ mb: 1 }}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "flex-end",
                  gap: { xs: 0.5, sm: 2 },
                  height: { xs: 110, sm: 160 },
                  mb: "-6px",
                  position: "relative",
                  zIndex: 1,
                }}
              >
                {row.map((item) => (
                  <Tooltip
                    key={item.key}
                    title={item.title}
                    arrow
                    placement="top"
                    enterTouchDelay={0}
                    leaveTouchDelay={2500}
                  >
                    <motion.img
                      src={item.img}
                      alt={item.alt}
                      draggable={false}
                      whileHover={{ y: -8, scale: 1.06 }}
                      transition={{ type: "spring", stiffness: 300, damping: 18 }}
                      style={{
                        height: `${(item.scale * 100).toFixed(1)}%`,
                        width: "auto",
                        minWidth: 0,
                        maxWidth: "100%",
                        flexShrink: 1,
                        objectFit: "contain",
                        objectPosition: "center bottom",
                        cursor: "pointer",
                        filter: "drop-shadow(0 6px 6px rgba(0,0,0,.6))",
                      }}
                    />
                  </Tooltip>
                ))}
              </Box>
              <img src={IMG_SHELF} alt="" draggable={false} style={{ width: "100%", display: "block" }} />
            </Box>
          ))}

          {/* Lighting: dim everything away from the cursor, then add a warm spotlight on top */}
          <motion.div
            style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2, background: shade }}
          />
          <motion.div
            style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 3, background: light, mixBlendMode: "soft-light" }}
          />

          {/* Glass reflection */}
          <motion.div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: -40,
              right: -40,
              x: glassX,
              pointerEvents: "none",
              zIndex: 4,
              background:
                "linear-gradient(115deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,.02) 35%, transparent 36%, transparent 60%, rgba(255,255,255,.05) 61%, transparent 75%)",
            }}
          />
        </Box>
      </Box>
    </Box>
  );
};

const variants = {
  enter: (dir: number) => ({ x: dir > 0 ? 120 : -120, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -120 : 120, opacity: 0 }),
};

const TrophyCabinet: React.FC = () => {
  const [users, setUsers] = useState<CabinetUser[]>([]);
  const [[index, direction], setPage] = useState<[number, number]>([0, 0]);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/trophies?leagueType=raw");
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    })();
  }, []);

  const go = useCallback(
    (dir: number) => {
      if (users.length === 0) return;
      setPage(([i]) => [(i + dir + users.length) % users.length, dir]);
    },
    [users.length]
  );

  if (users.length === 0) return null;
  const user = users[index];

  return (
    <Box
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
      sx={{ outline: "none" }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <IconButton aria-label="Jugador anterior" onClick={() => go(-1)} size="large">
          <ChevronLeftIcon fontSize="large" />
        </IconButton>

        <Box sx={{ flex: 1, overflow: "hidden", minHeight: 420, p: { xs: 2, sm: 5 } }}>
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={user.user_id}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(_, info) => {
                if (info.offset.x < -80) go(1);
                else if (info.offset.x > 80) go(-1);
              }}
            >
              <Cabinet user={user} />
            </motion.div>
          </AnimatePresence>
        </Box>

        <IconButton aria-label="Jugador siguiente" onClick={() => go(1)} size="large">
          <ChevronRightIcon fontSize="large" />
        </IconButton>
      </Box>

      {/* Dots */}
      <Box sx={{ display: "flex", justifyContent: "center", gap: 1, mt: 2 }}>
        {users.map((u, i) => (
          <Box
            key={u.user_id}
            role="button"
            aria-label={u.user_name}
            onClick={() => setPage([i, i > index ? 1 : -1])}
            sx={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              cursor: "pointer",
              bgcolor: i === index ? "text.primary" : "action.disabled",
              transition: "background-color .2s",
            }}
          />
        ))}
      </Box>
    </Box>
  );
};

export default TrophyCabinet;
