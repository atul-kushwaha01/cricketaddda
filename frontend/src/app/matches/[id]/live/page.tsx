"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Radio, BarChart3, Loader2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useSocket } from "@/lib/socket";
import type { ApiResponse, LiveScore, MatchScorecard } from "@/types";

export default function LiveMatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [realtimeScore, setRealtimeScore] = useState<LiveScore | null>(null);

  const { data: initialLive, isLoading } = useQuery({
    queryKey: ["match-live-score", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<LiveScore>>(
        `/api/matches/${id}/live-score`
      );
      return res.data.data;
    },
  });

  const { data: scorecard, refetch: refetchScorecard } = useQuery({
    queryKey: ["match-scorecard", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<MatchScorecard>>(
        `/api/matches/${id}/scorecard`
      );
      return res.data.data;
    },
  });

  const { status: socketStatus } = useSocket(id, {
    onScoreUpdate: (data) => {
      setRealtimeScore(data);
      refetchScorecard();
    },
    onMatchEnd: ({ liveScore }) => {
      setRealtimeScore(liveScore);
      refetchScorecard();
    },
  });

  const live = realtimeScore ?? initialLive;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/matches"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Matches
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs capitalize">
              Socket: {socketStatus}
            </Badge>
            <Link href={`/matches/${id}/analytics`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <BarChart3 className="h-4 w-4" />
                Analytics
              </Button>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : live ? (
          <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent">
            <CardHeader>
              <div className="flex items-center justify-between">
                <Badge
                  variant={live.status === "LIVE" ? "destructive" : "secondary"}
                  className="gap-1"
                >
                  {live.status === "LIVE" && (
                    <Radio className="h-3 w-3 animate-pulse" />
                  )}
                  {live.status}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Innings {live.inningNumber}
                </span>
              </div>
              <CardTitle className="text-2xl mt-2">
                {live.battingTeamName} vs {live.bowlingTeamName}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-baseline gap-4">
                <span className="text-4xl font-extrabold tracking-tight">
                  {live.score}/{live.wickets}
                </span>
                <span className="text-lg text-muted-foreground">
                  ({live.overs} overs)
                </span>
                <span className="text-sm font-medium text-emerald-600">
                  CRR: {live.runRate}
                </span>
                {live.target !== null && (
                  <span className="text-sm font-medium text-amber-600">
                    Target: {live.target} · RRR: {live.requiredRunRate ?? 0}
                  </span>
                )}
              </div>

              {live.lastBall && (
                <p className="text-sm text-muted-foreground">
                  Last ball: <strong>{live.lastBall.description}</strong>
                </p>
              )}

              {live.batsmenOnCrease.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {live.batsmenOnCrease.map((b) => (
                    <div
                      key={b.id}
                      className="flex justify-between rounded-lg border bg-card px-3 py-2 text-sm"
                    >
                      <span className="font-medium">{b.name}</span>
                      <span>
                        {b.runs} ({b.balls})
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {live.currentBowler && (
                <div className="rounded-lg border bg-card px-3 py-2 text-sm flex justify-between">
                  <span className="font-medium">
                    Bowler: {live.currentBowler.name}
                  </span>
                  <span>
                    {live.currentBowler.overs} ov · {live.currentBowler.runs} runs ·{" "}
                    {live.currentBowler.wickets} wkts
                  </span>
                </div>
              )}

              {live.recentOvers.length > 0 && (
                <div className="space-y-1 text-xs text-muted-foreground">
                  {live.recentOvers.map((over, idx) => (
                    <p key={idx} className="font-mono">
                      {over}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        {/* Full Scorecard */}
        {scorecard?.result && (
          <Card className="p-4 border-emerald-500/30 bg-emerald-500/5">
            <p className="font-semibold text-emerald-700">{scorecard.result}</p>
          </Card>
        )}

        {(scorecard?.innings ?? []).map((inn) => (
          <Card key={inn.inningNumber}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span>
                  {inn.battingTeamName} — Innings {inn.inningNumber}
                </span>
                <span>
                  {inn.totalRuns}/{inn.totalWickets} ({inn.totalOvers} ov)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Batter</TableHead>
                    <TableHead>Dismissal</TableHead>
                    <TableHead className="text-right">R</TableHead>
                    <TableHead className="text-right">B</TableHead>
                    <TableHead className="text-right">4s</TableHead>
                    <TableHead className="text-right">6s</TableHead>
                    <TableHead className="text-right">SR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inn.battingCard.map((b) => (
                    <TableRow key={b.batsmanId}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/players/${b.batsmanId}`}
                          className="hover:text-emerald-600"
                        >
                          {b.batsmanName}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        {b.howOut}
                      </TableCell>
                      <TableCell className="text-right font-bold">{b.runs}</TableCell>
                      <TableCell className="text-right">{b.balls}</TableCell>
                      <TableCell className="text-right">{b.fours}</TableCell>
                      <TableCell className="text-right">{b.sixes}</TableCell>
                      <TableCell className="text-right">{b.strikeRate}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {inn.bowlingCard.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bowler</TableHead>
                      <TableHead className="text-right">O</TableHead>
                      <TableHead className="text-right">M</TableHead>
                      <TableHead className="text-right">R</TableHead>
                      <TableHead className="text-right">W</TableHead>
                      <TableHead className="text-right">Econ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inn.bowlingCard.map((bw) => (
                      <TableRow key={bw.bowlerId}>
                        <TableCell className="font-medium">
                          {bw.bowlerName}
                        </TableCell>
                        <TableCell className="text-right">{bw.overs}</TableCell>
                        <TableCell className="text-right">{bw.maidens}</TableCell>
                        <TableCell className="text-right">{bw.runs}</TableCell>
                        <TableCell className="text-right font-bold">
                          {bw.wickets}
                        </TableCell>
                        <TableCell className="text-right">{bw.economy}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
