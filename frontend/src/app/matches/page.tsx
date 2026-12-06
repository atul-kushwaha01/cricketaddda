"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Radio, Calendar, MapPin, Loader2, BarChart3 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/lib/api";
import type { Match, ApiResponse } from "@/types";

interface LiveMatchWithTournament extends Match {
  tournament?: { id: string; name: string; format: string; overs: number };
}

export default function MatchesPage() {
  const { data: liveMatches, isLoading } = useQuery({
    queryKey: ["live-matches"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<LiveMatchWithTournament[]>>(
        "/api/matches/live"
      );
      return res.data.data;
    },
    refetchInterval: 15000,
  });

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Radio className="h-6 w-6 text-red-500 animate-pulse" />
            Live Matches
          </h1>
          <p className="text-sm text-muted-foreground">
            Real-time scores from ongoing cricket matches
          </p>
        </div>
        <Link href="/tournaments">
          <Button variant="outline">Browse All Tournaments</Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : (liveMatches ?? []).length === 0 ? (
        <Card className="p-12 text-center">
          <Radio className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
          <p className="font-medium">No matches are live right now</p>
          <p className="text-sm text-muted-foreground mt-1">
            Check tournaments for upcoming fixtures and completed scorecards.
          </p>
          <Link href="/tournaments" className="mt-4 inline-block">
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
              View Tournaments
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(liveMatches ?? []).map((m) => (
            <Card key={m.id} className="border-red-500/20">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <Badge variant="destructive" className="gap-1">
                    <Radio className="h-3 w-3 animate-pulse" />
                    LIVE
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {m.tournament?.name} · {m.tournament?.format}
                  </span>
                </div>
                <CardTitle className="text-lg mt-2">
                  {m.teamA?.name ?? "Team A"} vs {m.teamB?.name ?? "Team B"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {(m.innings ?? []).map((inn) => {
                  const battingName =
                    inn.battingTeamId === m.teamAId
                      ? m.teamA?.name
                      : m.teamB?.name;
                  return (
                    <div
                      key={inn.id}
                      className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                    >
                      <span className="font-medium">{battingName}</span>
                      <span className="font-bold">
                        {inn.totalRuns}/{inn.totalWickets} ({inn.totalOvers} ov)
                      </span>
                    </div>
                  );
                })}
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {m.venue}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {format(new Date(m.date), "MMM d, HH:mm")}
                  </span>
                </div>
                <div className="flex gap-2 pt-2">
                  <Link href={`/matches/${m.id}/live`} className="flex-1">
                    <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                      Watch Live
                    </Button>
                  </Link>
                  <Link href={`/matches/${m.id}/analytics`}>
                    <Button variant="outline" size="icon" title="Analytics">
                      <BarChart3 className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
