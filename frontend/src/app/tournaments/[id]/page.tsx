"use client";

import { useState, use } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowLeft,
  Trophy,
  Users,
  Swords,
  CalendarPlus,
  Plus,
  BarChart3,
  Loader2,
  MapPin,
  Calendar,
  Radio,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AddTeamDialog } from "@/components/add-team-dialog";
import { AddPlayersSection } from "@/components/add-players-section";
import { GenerateFixturesDialog } from "@/components/generate-fixtures-dialog";
import api from "@/lib/api";
import type { Tournament, Team, ApiResponse } from "@/types";

export default function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const [addTeamOpen, setAddTeamOpen] = useState(false);
  const [fixturesOpen, setFixturesOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);

  const { data: tournament, isLoading } = useQuery({
    queryKey: ["tournament", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Tournament>>(`/api/tournaments/${id}`);
      return res.data.data;
    },
  });

  const userId = (session?.user as { id?: string } | undefined)?.id;
  const isOwner = Boolean(userId && tournament?.createdById === userId);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["tournament", id] });
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (!tournament) {
    return (
      <AppShell>
        <Card className="p-10 text-center">
          <p className="font-semibold">Tournament not found</p>
          <Link href="/tournaments" className="mt-4 inline-block">
            <Button variant="outline">Back to Tournaments</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const teams = tournament.teams ?? [];
  const matches = tournament.matches ?? [];
  const pointsTable = tournament.pointsTable ?? [];

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tournaments
        </Link>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline">{tournament.status}</Badge>
              <Badge variant="secondary">
                {tournament.format} · {tournament.overs} Overs
              </Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              {tournament.name}
            </h1>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {tournament.venue}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {format(new Date(tournament.startDate), "MMM d, yyyy")} –{" "}
                {format(new Date(tournament.endDate), "MMM d, yyyy")}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/tournaments/${id}/analytics`}>
              <Button variant="outline" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                Analytics
              </Button>
            </Link>
            {isOwner && (
              <>
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => setAddTeamOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Add Team
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  disabled={teams.length < 2}
                  onClick={() => setFixturesOpen(true)}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Generate Fixtures
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Teams */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-emerald-500" />
              Teams ({teams.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {teams.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No teams registered yet.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {teams.map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() =>
                      setSelectedTeam(selectedTeam?.id === team.id ? null : team)
                    }
                    className={`text-left rounded-xl border p-4 transition-all hover:border-emerald-500/40 ${
                      selectedTeam?.id === team.id
                        ? "border-emerald-500 bg-emerald-500/5"
                        : "bg-card"
                    }`}
                  >
                    <p className="font-semibold">{team.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {team.city} · {team._count?.players ?? team.players?.length ?? 0}{" "}
                      players
                    </p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Manage Players for selected team (Owner) */}
        {isOwner && selectedTeam && (
          <AddPlayersSection
            teamId={selectedTeam.id}
            teamName={selectedTeam.name}
            onPlayersChanged={refresh}
          />
        )}

        {/* Matches */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Swords className="h-5 w-5 text-emerald-500" />
              Matches ({matches.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {matches.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No matches scheduled yet.
              </p>
            ) : (
              <div className="space-y-3">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge
                          variant={m.status === "LIVE" ? "destructive" : "outline"}
                          className="text-xs"
                        >
                          {m.status === "LIVE" && (
                            <Radio className="h-3 w-3 mr-1 animate-pulse" />
                          )}
                          {m.status}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {m.matchType.replace(/_/g, " ")} ·{" "}
                          {format(new Date(m.date), "MMM d, yyyy HH:mm")}
                        </span>
                      </div>
                      <p className="font-semibold">
                        {m.teamA?.name ?? "Team A"} vs {m.teamB?.name ?? "Team B"}
                      </p>
                      {m.result && (
                        <p className="text-sm text-emerald-600 mt-0.5">
                          {m.result}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Link href={`/matches/${m.id}/live`}>
                        <Button variant="outline" size="sm">
                          {m.status === "LIVE" ? "Watch Live" : "Scorecard"}
                        </Button>
                      </Link>
                      {isOwner && m.status !== "COMPLETED" && (
                        <Link href={`/matches/${m.id}/scoring`}>
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            Score Match
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Points Table */}
        {pointsTable.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Trophy className="h-5 w-5 text-emerald-500" />
                Points Table
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-right">P</TableHead>
                    <TableHead className="text-right">W</TableHead>
                    <TableHead className="text-right">L</TableHead>
                    <TableHead className="text-right">T</TableHead>
                    <TableHead className="text-right">NRR</TableHead>
                    <TableHead className="text-right">Pts</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pointsTable.map((row) => (
                    <TableRow key={row.teamId}>
                      <TableCell className="font-medium">{row.teamName}</TableCell>
                      <TableCell className="text-right">{row.played}</TableCell>
                      <TableCell className="text-right">{row.won}</TableCell>
                      <TableCell className="text-right">{row.lost}</TableCell>
                      <TableCell className="text-right">{row.tied}</TableCell>
                      <TableCell className="text-right">
                        {row.nrr >= 0 ? `+${row.nrr.toFixed(2)}` : row.nrr.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {row.points}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {isOwner && (
        <>
          <AddTeamDialog
            tournamentId={id}
            open={addTeamOpen}
            onOpenChange={setAddTeamOpen}
            onTeamAdded={() => {
              setAddTeamOpen(false);
              refresh();
            }}
          />
          <GenerateFixturesDialog
            open={fixturesOpen}
            onOpenChange={setFixturesOpen}
            tournamentId={id}
            tournamentVenue={tournament.venue}
            tournamentStartDate={tournament.startDate}
            teams={teams}
            onFixturesGenerated={refresh}
          />
        </>
      )}
    </AppShell>
  );
}
