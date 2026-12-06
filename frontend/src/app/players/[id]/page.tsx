"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, User, Loader2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/lib/api";
import type { ApiResponse, Player } from "@/types";

export default function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const { data: player, isLoading } = useQuery({
    queryKey: ["player-detail", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Player>>(`/api/players/${id}`);
      return res.data.data;
    },
  });

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : !player ? (
          <Card className="p-8 text-center">Player not found.</Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-full bg-emerald-500/10 flex items-center justify-center">
                    <User className="h-7 w-7 text-emerald-600" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">{player.name}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline">#{player.jerseyNo}</Badge>
                      <Badge variant="secondary">
                        {player.role.replace(/_/g, " ")}
                      </Badge>
                      {player.team && (
                        <span className="text-sm text-muted-foreground">
                          {player.team.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {player.stats && (
              <div className="grid gap-6 sm:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Batting Career</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Matches</span>
                      <span className="font-semibold">{player.stats.batting.matches}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Runs</span>
                      <span className="font-semibold">{player.stats.batting.runs}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Highest Score</span>
                      <span className="font-semibold">{player.stats.batting.highestScore}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Average</span>
                      <span className="font-semibold">{player.stats.batting.average}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Strike Rate</span>
                      <span className="font-semibold">{player.stats.batting.strikeRate}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Bowling Career</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Overs</span>
                      <span className="font-semibold">{player.stats.bowling.oversBowled}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Wickets</span>
                      <span className="font-semibold">{player.stats.bowling.wickets}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Best</span>
                      <span className="font-semibold">{player.stats.bowling.bestBowling}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Economy</span>
                      <span className="font-semibold">{player.stats.bowling.economy}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Average</span>
                      <span className="font-semibold">{player.stats.bowling.average}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
