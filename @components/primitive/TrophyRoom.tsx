import React, { useState, useMemo, ReactNode, useEffect  } from "react";
import TrophyCabinet from "./TrophyCabinet";
import { ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, TablePagination, Card, Box, IconButton, TextField, MenuItem, Select, InputLabel, FormControl } from "@mui/material";


interface HistoryData {
    user_name: string;
    leagues_won: number;
    matches_played: number;
    victories: number;
    draws: number;
    losses: number;
    total_points: number;
    goals_favor: number;
    goals_against: number;
    goal_diff: number;
    yellow_cards: number;
    red_cards: number;
}

const columnNames = {
    user_name: "Jugador",
    leagues_won: "Ligas ganadas",
    total_points: "Pts.",
    matches_played: "PJ",
    victories: "PG",
    draws: "PE",
    losses: "PP",
    goals_favor: "GF",
    goals_against: "GC",
    goal_diff: "DG",
    yellow_cards: "T.Am.",
    red_cards: "T.Rojas"
};

interface TrophyRoomProps {
}

const TrophyRoom: React.FC<TrophyRoomProps> = () => {

    const [historyData, setHistoryData] = useState<HistoryData[]>([]);
    const [leagueOptions, setLeagueOptions] = useState<{ ID: number; league_name: string; created_at: string }[]>([]);
    const [since, setSince] = useState<string>("");
    const [until, setUntil] = useState<string>("");
    const [view, setView] = useState<"cabinet" | "table">("cabinet");

    // Leagues available for the "Desde" filter, oldest first
    useEffect(() => {
        const fetchLeagues = async () => {
            const res = await fetch(`/api/leagues`);
            const data = await res.json();
            const raw = (data.leagues ?? [])
                .filter((l: any) => l.type === "raw" && l.created_at)
                .sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            setLeagueOptions(raw);
        };
        fetchLeagues();
    }, []);

    useEffect(() => {
        const fetchHistory = async () => {
            const params = new URLSearchParams({ leagueType: "raw" });
            if (since) params.set("since", since);
            if (until) params.set("until", until);
            const res = await fetch(`/api/userhistory?${params.toString()}`);
            const data = await res.json();
            setHistoryData(Array.isArray(data) ? data : []);
        };
        fetchHistory();
    }, [since, until]);

    const invalidRange = !!since && !!until && since > until;

    const columns = Object.keys(columnNames)

    const viewToggle = (
        <Box sx={{ display: "flex", justifyContent: "center", marginTop: 11 }}>
            <ToggleButtonGroup
                exclusive
                size="small"
                value={view}
                onChange={(_, v) => v && setView(v)}
            >
                <ToggleButton value="cabinet">Vitrinas</ToggleButton>
                <ToggleButton value="table">Clasificación histórica</ToggleButton>
            </ToggleButtonGroup>
        </Box>
    );

    if (view === "cabinet") {
        return (
            <>
                {viewToggle}
                <Paper sx={{ padding: 4, marginTop: 2 }}>
                    <TrophyCabinet />
                </Paper>
            </>
        );
    }

    return (
        <>
        {viewToggle}
        <Paper
  sx={{
    padding: 4,
    marginTop: 2,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  }}
>
  <Box sx={{ width: "100%" }}>
  <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 2 }}>
    {([
      { id: "since", label: "Desde", value: since, set: setSince, empty: "Todas las ligas" },
      { id: "until", label: "Hasta", value: until, set: setUntil, empty: "Sin límite" },
    ] as const).map((f) => (
      <FormControl key={f.id} size="small" sx={{ minWidth: 320 }} error={invalidRange}>
        <InputLabel id={`${f.id}-label`}>{f.label}</InputLabel>
        <Select
          labelId={`${f.id}-label`}
          label={f.label}
          value={f.value}
          onChange={(e) => f.set(e.target.value as string)}
        >
          <MenuItem value="">{f.empty}</MenuItem>
          {leagueOptions.map((l) => {
            const date = new Date(l.created_at);
            return (
              <MenuItem key={l.ID} value={date.toISOString().slice(0, 10)}>
                {l.league_name?.trim()} ({date.toLocaleDateString("es-ES")})
              </MenuItem>
            );
          })}
        </Select>
      </FormControl>
    ))}
  </Box>
  {invalidRange && (
    <Box sx={{ color: "error.main", mb: 2 }}>"Desde" es posterior a "Hasta": no hay ligas en ese rango.</Box>
  )}
  <TableContainer sx={{ overflowY: "auto" }}>
    <Table stickyHeader>
      <TableHead>
        <TableRow>
          {columns.map((col) => (
            <TableCell
              key={col}
              sx={{
                fontWeight: "bold",
                textAlign: "center",
                backgroundColor:
                    col === "total_points" ? "lightgray" : "transparent",
                // Left border for goals_favor column
                borderLeft:
                  col === "goals_favor" ? "1px solid lightgray" : undefined,
                // Right border for goal_diff column
                borderRight:
                  col === "goal_diff" ? "1px solid lightgray" : undefined,
              }}
            >
              {columnNames[col as keyof typeof columnNames]}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>

      <TableBody sx={{ backgroundColor: "#fafafa" }}>
        {historyData &&
          historyData.length > 0 &&
          historyData.map((row, index) => (
            <TableRow key={index}>
              {columns.map((col) => (
                <TableCell
                  key={col}
                  align="center"
                  sx={{
                    backgroundColor:
                      col === "total_points" ? "lightgray" : "transparent",

                    // Left border for goals_favor column
                    borderLeft:
                      col === "goals_favor"
                        ? "1px solid lightgray"
                        : undefined,

                    // Right border for goal_diff column
                    borderRight:
                      col === "goal_diff"
                        ? "1px solid lightgray"
                        : undefined,
                  }}
                >
                  {row[col as keyof HistoryData]}
                </TableCell>
              ))}
            </TableRow>
          ))}
      </TableBody>
    </Table>
  </TableContainer>
  </Box>
</Paper>
        </>
    );
    };

export default TrophyRoom;