import React, { useCallback, useEffect, useState } from "react";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { AnimatePresence, motion } from "framer-motion";

interface CabinetUser {
  user_id: number;
  user_name: string;
  legacy: number;
  trophies: { league_id: number; league_name: string; created_at: string }[];
}

type CabinetItem = { key: string; legacy: boolean; title: React.ReactNode };

const TROPHIES_PER_SHELF = 4;
const MIN_SHELVES = 2;
// Images live in public/static (same folder as the rest of the app images).
const IMG_BASE = "/static";
const IMG_TROPHY = `${IMG_BASE}/trophyroom_trofeo.png`;          // registered league
const IMG_TROPHY_LEGACY = `${IMG_BASE}/trophyroom_trofeobn.png`; // "blanco y negro" league
const IMG_SHELF = `${IMG_BASE}/trophyroom_vitrina.png`;

const toItems = (u: CabinetUser): CabinetItem[] => [
  // Pre-app leagues first: they are the oldest
  ...Array.from({ length: u.legacy }, (_, i) => ({
    key: `legacy-${i}`,
    legacy: true,
    title: <strong>Liga en blanco y negro</strong>,
  })),
  ...u.trophies.map((t) => ({
    key: `league-${t.league_id}`,
    legacy: false,
    title: (
      <>
        <strong>{t.league_name}</strong>
        <br />
        {new Date(t.created_at).toLocaleDateString("es-ES")}
      </>
    ),
  })),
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

  return (
    <Box sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
      <Box sx={{ textAlign: "center", mb: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          {user.user_name}
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          {items.length === 0 ? "Aún sin ligas ganadas" : `${items.length} ${items.length === 1 ? "liga ganada" : "ligas ganadas"}`}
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
                      src={item.legacy ? IMG_TROPHY_LEGACY : IMG_TROPHY}
                      alt={item.legacy ? "Liga en blanco y negro" : "Copa"}
                      draggable={false}
                      whileHover={{ y: -8, scale: 1.06 }}
                      transition={{ type: "spring", stiffness: 300, damping: 18 }}
                      style={{
                        height: "100%",
                        width: "auto",
                        objectFit: "contain",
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

          {/* Glass reflection */}
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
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
