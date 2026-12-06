"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BarChart3, Loader2, Trophy } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import api from "@/lib/api";
import type { ApiResponse, PointsTableEntry, Tournament } from "@/types";

interface TopBatsman {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  fours: number;
  sixes: number;
}

interface TopBowler {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  overs: string;
  wickets: number;
  economy: number;
  bestFigures: string;
}

export default function TournamentAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const { data: tournament } = useQuery({
    queryKey: ["tournament-basic", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Tournament>>(`/api/tournaments/${id}`);
      return res.data.data;
    },
  });

  const { data: pointsTable, isLoading: loadingPoints } = useQuery({
    queryKey: ["tournament-points", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PointsTableEntry[]>>(
        `/api/tournaments/${id}/analytics/points-table`
      );
      return res.data.data;
    },
  });

  const { data: topBatsmen } = useQuery({
    queryKey: ["tournament-top-batsmen", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TopBatsman[]>>(
        `/api/tournaments/${id}/analytics/top-batsmen?limit=10`
      );
      return res.data.data;
    },
  });

  const { data: topBowlers } = useQuery({
    queryKey: ["tournament-top-bowlers", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<TopBowler[]>>(
        `/api/tournaments/${id}/analytics/top-bowlers?limit=10`
      );
      return res.data.data;
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href={`/tournaments/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tournament
        </Link>

        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-emerald-500" />
            {tournament?.name ?? "Tournament"} — Analytics
          </h1>
        </div>

        {loadingPoints ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Points Table */}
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
                      <TableHead className="text-right">Played</TableHead>
                      <TableHead className="text-right">Won</TableHead>
                      <TableHead className="text-right">Lost</TableHead>
                      <TableHead className="text-right">NRR</TableHead>
                      <TableHead className="text-right">Points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(pointsTable ?? []).map((row) => (
                      <TableRow key={row.teamId}>
                        <TableCell className="font-medium">{row.teamName}</TableCell>
                        <TableCell className="text-right">{row.played}</TableCell>
                        <TableCell className="text-right">{row.won}</TableCell>
                        <TableCell className="text-right">{row.lost}</TableCell>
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

            {/* Charts Grid */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Top Run Scorers</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {(topBatsmen ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No batting data yet.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(topBatsmen ?? []).slice(0, 6)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="playerName" tick={{ fontSize: 12 }} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="runs" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Top Wicket Takers</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {(topBowlers ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No bowling data yet.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(topBowlers ?? []).slice(0, 6)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="playerName" tick={{ fontSize: 12 }} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="wickets" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Leaderboards */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Batting Leaderboard</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead>Team</TableHead>
                        <TableHead className="text-right">Runs</TableHead>
                        <TableHead className="text-right">SR</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(topBatsmen ?? []).map((b) => (
                        <TableRow key={b.playerId}>
                          <TableCell className="font-medium">
                            <Link
                              href={`/players/${b.playerId}`}
                              className="hover:text-emerald-600"
                            >
                              {b.playerName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {b.teamName}
                          </TableCell>
                          <TableCell className="text-right font-bold">{b.runs}</TableCell>
                          <TableCell className="text-right">{b.strikeRate}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Bowling Leaderboard</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead>Team</TableHead>
                        <TableHead className="text-right">Wkts</TableHead>
                        <TableHead className="text-right">Econ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(topBowlers ?? []).map((b) => (
                        <TableRow key={b.playerId}>
                          <TableCell className="font-medium">
                            <Link
                              href={`/players/${b.playerId}`}
                              className="hover:text-emerald-600"
                            >
                              {b.playerName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {b.teamName}
                          </TableCell>
                          <TableCell className="text-right font-bold">{b.wickets}</TableCell>
                          <TableCell className="text-right">{b.economy}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
