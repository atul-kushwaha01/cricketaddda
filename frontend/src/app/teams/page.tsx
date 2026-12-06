"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Plus, Loader2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AddTeamDialog } from "@/components/add-team-dialog";
import { AddPlayersSection } from "@/components/add-players-section";
import api from "@/lib/api";
import type { Tournament, Team, PaginatedResponse, ApiResponse } from "@/types";

export default function TeamsPage() {
  const queryClient = useQueryClient();
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const { data: tournamentsData, isLoading } = useQuery({
    queryKey: ["teams-page-tournaments"],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<Tournament>>(
        "/api/tournaments?limit=50"
      );
      return res.data.data;
    },
  });

  const tournaments = tournamentsData ?? [];
  const activeTournamentId = selectedTournamentId || tournaments[0]?.id || "";

  const { data: teams, isLoading: loadingTeams } = useQuery({
    queryKey: ["tournament-teams", activeTournamentId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Team[]>>(
        `/api/tournaments/${activeTournamentId}/teams`
      );
      return res.data.data;
    },
    enabled: Boolean(activeTournamentId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({
      queryKey: ["tournament-teams", activeTournamentId],
    });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Users className="h-6 w-6 text-emerald-500" />
              Teams &amp; Rosters
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage tournament teams and assign players
            </p>
          </div>
          {activeTournamentId && (
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Add Team
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : tournaments.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="font-medium">No tournaments available yet</p>
            <Link href="/tournaments/create" className="mt-4 inline-block">
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Create Tournament
              </Button>
            </Link>
          </Card>
        ) : (
          <>
            <div className="max-w-sm">
              <Select
                value={activeTournamentId}
                onValueChange={(v) => {
                  if (v) {
                    setSelectedTournamentId(v);
                    setSelectedTeam(null);
                  }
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

            {loadingTeams ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (teams ?? []).length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                No teams in this tournament yet.
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(teams ?? []).map((team) => (
                  <Card
                    key={team.id}
                    className={`cursor-pointer transition-all hover:border-emerald-500/40 ${
                      selectedTeam?.id === team.id
                        ? "border-emerald-500 bg-emerald-500/5"
                        : ""
                    }`}
                    onClick={() =>
                      setSelectedTeam(selectedTeam?.id === team.id ? null : team)
                    }
                  >
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{team.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">
                      {team.city} · {team._count?.players ?? 0} players
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {selectedTeam && (
              <AddPlayersSection
                teamId={selectedTeam.id}
                teamName={selectedTeam.name}
                onPlayersChanged={refresh}
              />
            )}
          </>
        )}
      </div>

      {activeTournamentId && (
        <AddTeamDialog
          tournamentId={activeTournamentId}
          open={addOpen}
          onOpenChange={setAddOpen}
          onTeamAdded={() => {
            setAddOpen(false);
            refresh();
          }}
        />
      )}
    </AppShell>
  );
}
