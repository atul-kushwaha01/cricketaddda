"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { CalendarDays, CalendarPlus, Loader2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GenerateFixturesDialog } from "@/components/generate-fixtures-dialog";
import api from "@/lib/api";
import type { Tournament, Match, Team, PaginatedResponse, ApiResponse } from "@/types";

export default function SchedulePage() {
  const queryClient = useQueryClient();
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [fixturesOpen, setFixturesOpen] = useState(false);

  const { data: tournamentsData, isLoading } = useQuery({
    queryKey: ["schedule-tournaments"],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<Tournament>>(
        "/api/tournaments?limit=50"
      );
      return res.data.data;
    },
  });

  const tournaments = tournamentsData ?? [];
  const activeTournament =
    tournaments.find((t) => t.id === selectedTournamentId) ?? tournaments[0];
  const activeId = activeTournament?.id ?? "";

  const { data: matches, isLoading: loadingMatches } = useQuery({
    queryKey: ["schedule-matches", activeId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Match[]>>(
        `/api/tournaments/${activeId}/matches`
      );
      return res.data.data;
    },
    enabled: Boolean(activeId),
  });

  const { data: teams } = useQuery({
    queryKey: ["schedule-teams", activeId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Team[]>>(
        `/api/tournaments/${activeId}/teams`
      );
      return res.data.data;
    },
    enabled: Boolean(activeId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["schedule-matches", activeId] });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <CalendarDays className="h-6 w-6 text-emerald-500" />
              Match Schedule
            </h1>
            <p className="text-sm text-muted-foreground">
              View fixtures and generate schedules for tournaments
            </p>
          </div>
          {activeTournament && (
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              disabled={(teams ?? []).length < 2}
              onClick={() => setFixturesOpen(true)}
            >
              <CalendarPlus className="h-4 w-4" />
              Generate Fixtures
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : tournaments.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            No tournaments found.
          </Card>
        ) : (
          <>
            <div className="max-w-sm">
              <Select
                value={activeId}
                onValueChange={(v) => {
                  if (v) setSelectedTournamentId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select tournament" />
                </SelectTrigger>
                <SelectContent>
                  {tournaments.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {loadingMatches ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (matches ?? []).length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                No matches scheduled for this tournament yet.
              </Card>
            ) : (
              <div className="space-y-3">
                {(matches ?? []).map((m) => (
                  <Card key={m.id}>
                    <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">{m.status}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(m.date), "MMM d, yyyy · HH:mm")} ·{" "}
                            {m.venue}
                          </span>
                        </div>
                        <p className="font-semibold">
                          {m.teamA?.name ?? "Team A"} vs {m.teamB?.name ?? "Team B"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Link href={`/matches/${m.id}/live`}>
                          <Button variant="outline" size="sm">
                            View
                          </Button>
                        </Link>
                        {m.status !== "COMPLETED" && (
                          <Link href={`/matches/${m.id}/scoring`}>
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              Score
                            </Button>
                          </Link>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {activeTournament && (
        <GenerateFixturesDialog
          open={fixturesOpen}
          onOpenChange={setFixturesOpen}
          tournamentId={activeTournament.id}
          tournamentVenue={activeTournament.venue}
          tournamentStartDate={activeTournament.startDate}
          teams={(teams ?? []).map((t) => ({
            id: t.id,
            name: t.name,
            city: t.city,
          }))}
          onFixturesGenerated={refresh}
        />
      )}
    </AppShell>
  );
}
