"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Undo2, Flag, Play } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import api from "@/lib/api";
import type {
  ApiResponse,
  Match,
  Team,
  LiveScore,
  ExtrasType,
  WicketType,
} from "@/types";

interface MatchDetailResponse extends Match {
  tournament?: { id: string; name: string; format: string; overs: number };
}

export default function MatchScoringPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();

  const [tossWinner, setTossWinner] = useState("");
  const [tossDecision, setTossDecision] = useState<"BAT" | "BOWL">("BAT");
  const [batsmanId, setBatsmanId] = useState("");
  const [bowlerId, setBowlerId] = useState("");
  const [extrasType, setExtrasType] = useState<ExtrasType | "NONE">("NONE");
  const [isWicket, setIsWicket] = useState(false);
  const [wicketType, setWicketType] = useState<WicketType>("BOWLED");
  const [busy, setBusy] = useState(false);

  const { data: match, isLoading } = useQuery({
    queryKey: ["scoring-match", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<MatchDetailResponse>>(
        `/api/matches/${id}`
      );
      return res.data.data;
    },
  });

  const { data: liveScore } = useQuery({
    queryKey: ["scoring-live", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<LiveScore>>(
        `/api/matches/${id}/live-score`
      );
      return res.data.data;
    },
    enabled: match?.status === "LIVE",
  });

  const { data: teamA } = useQuery({
    queryKey: ["team", match?.teamAId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Team>>(`/api/teams/${match!.teamAId}`);
      return res.data.data;
    },
    enabled: Boolean(match?.teamAId),
  });

  const { data: teamB } = useQuery({
    queryKey: ["team", match?.teamBId],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Team>>(`/api/teams/${match!.teamBId}`);
      return res.data.data;
    },
    enabled: Boolean(match?.teamBId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["scoring-match", id] });
    queryClient.invalidateQueries({ queryKey: ["scoring-live", id] });
  };

  const handleTossAndStart = async () => {
    if (!match || !tossWinner) {
      toast.error("Select toss winner");
      return;
    }
    const teamAPlayers = (teamA?.players ?? []).slice(0, 11).map((p) => p.id);
    const teamBPlayers = (teamB?.players ?? []).slice(0, 11).map((p) => p.id);
    if (teamAPlayers.length === 0 || teamBPlayers.length === 0) {
      toast.error("Both teams must have at least 1 player to start");
      return;
    }

    setBusy(true);
    try {
      if (!match.tossWinner) {
        await api.post(`/api/matches/${id}/toss`, { tossWinner, tossDecision });
      }
      await api.post(`/api/matches/${id}/start`, {
        teamAPlayingXI: teamAPlayers,
        teamBPlayingXI: teamBPlayers,
      });
      toast.success("Match is now LIVE!");
      refresh();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data
              ?.message
          : "Failed to start match";
      toast.error(msg || "Failed to start match");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordBall = async (runsScored: number) => {
    if (!batsmanId || !bowlerId) {
      toast.error("Select both batsman and bowler");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post<ApiResponse<{ message?: string }>>(
        `/api/matches/${id}/ball`,
        {
          batsmanId,
          bowlerId,
          runsScored,
          extrasType: extrasType === "NONE" ? null : extrasType,
          extrasRuns: extrasType === "NONE" ? 0 : 1,
          isWicket,
          wicketType: isWicket ? wicketType : null,
          fielderId: null,
        }
      );
      toast.success(res.data.message || "Ball recorded");
      setExtrasType("NONE");
      setIsWicket(false);
      refresh();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data
              ?.message
          : "Failed to record ball";
      toast.error(msg || "Failed to record ball");
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    setBusy(true);
    try {
      await api.delete(`/api/matches/${id}/ball/last`);
      toast.success("Last ball undone");
      refresh();
    } catch {
      toast.error("Failed to undo ball");
    } finally {
      setBusy(false);
    }
  };

  const handleEndInnings = async () => {
    setBusy(true);
    try {
      const res = await api.post<ApiResponse<LiveScore>>(
        `/api/matches/${id}/end-innings`
      );
      toast.success(res.data.message || "Innings ended");
      refresh();
    } catch {
      toast.error("Failed to end innings");
    } finally {
      setBusy(false);
    }
  };

  if (isLoading || !match) {
    return (
      <AppShell>
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  const battingPlayers =
    liveScore?.battingTeamId === teamA?.id
      ? teamA?.players ?? []
      : teamB?.players ?? [];
  const bowlingPlayers =
    liveScore?.bowlingTeamId === teamA?.id
      ? teamA?.players ?? []
      : teamB?.players ?? [];

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href={`/matches/${id}/live`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            View Live Scorecard
          </Link>
          <Badge variant={match.status === "LIVE" ? "destructive" : "outline"}>
            {match.status}
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {match.teamA?.name} vs {match.teamB?.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {match.status === "SCHEDULED" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Toss Winner</Label>
                    <Select
                      value={tossWinner}
                      onValueChange={(v) => {
                        if (v) setTossWinner(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select team" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={match.teamAId}>
                          {match.teamA?.name ?? "Team A"}
                        </SelectItem>
                        <SelectItem value={match.teamBId}>
                          {match.teamB?.name ?? "Team B"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Toss Decision</Label>
                    <Select
                      value={tossDecision}
                      onValueChange={(v) => {
                        if (v === "BAT" || v === "BOWL") setTossDecision(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BAT">Bat First</SelectItem>
                        <SelectItem value="BOWL">Bowl First</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  disabled={busy}
                  onClick={handleTossAndStart}
                >
                  <Play className="h-4 w-4" />
                  Record Toss &amp; Start Match
                </Button>
              </div>
            )}

            {match.status === "LIVE" && liveScore && (
              <div className="space-y-5">
                <div className="rounded-xl border bg-muted/40 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Innings {liveScore.inningNumber} · {liveScore.battingTeamName}
                    </p>
                    <p className="text-3xl font-bold">
                      {liveScore.score}/{liveScore.wickets}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        ({liveScore.overs} ov)
                      </span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={handleUndo}
                      className="gap-1.5"
                    >
                      <Undo2 className="h-4 w-4" />
                      Undo
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={handleEndInnings}
                      className="gap-1.5"
                    >
                      <Flag className="h-4 w-4" />
                      End Innings
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Striker (Batsman)</Label>
                    <Select
                      value={batsmanId}
                      onValueChange={(v) => {
                        if (v) setBatsmanId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select batsman" />
                      </SelectTrigger>
                      <SelectContent>
                        {battingPlayers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            #{p.jerseyNo} {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Bowler</Label>
                    <Select
                      value={bowlerId}
                      onValueChange={(v) => {
                        if (v) setBowlerId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select bowler" />
                      </SelectTrigger>
                      <SelectContent>
                        {bowlingPlayers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            #{p.jerseyNo} {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Extras</Label>
                    <Select
                      value={extrasType}
                      onValueChange={(v) => {
                        if (v) setExtrasType(v as ExtrasType | "NONE");
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">None</SelectItem>
                        <SelectItem value="WIDE">Wide (+1)</SelectItem>
                        <SelectItem value="NO_BALL">No Ball (+1)</SelectItem>
                        <SelectItem value="BYE">Bye (+1)</SelectItem>
                        <SelectItem value="LEG_BYE">Leg Bye (+1)</SelectItem>
                        <SelectItem value="PENALTY">Penalty (+1)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Wicket</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant={isWicket ? "destructive" : "outline"}
                        onClick={() => setIsWicket((w) => !w)}
                      >
                        {isWicket ? "Wicket: YES" : "Wicket: NO"}
                      </Button>
                      {isWicket && (
                        <Select
                          value={wicketType}
                          onValueChange={(v) => {
                            if (v) setWicketType(v as WicketType);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="BOWLED">Bowled</SelectItem>
                            <SelectItem value="CAUGHT">Caught</SelectItem>
                            <SelectItem value="LBW">LBW</SelectItem>
                            <SelectItem value="RUN_OUT">Run Out</SelectItem>
                            <SelectItem value="STUMPED">Stumped</SelectItem>
                            <SelectItem value="HIT_WICKET">Hit Wicket</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Record Runs</Label>
                  <div className="flex flex-wrap gap-2">
                    {[0, 1, 2, 3, 4, 6].map((runs) => (
                      <Button
                        key={runs}
                        disabled={busy}
                        onClick={() => handleRecordBall(runs)}
                        className={
                          runs === 4 || runs === 6
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white min-w-[56px]"
                            : "min-w-[56px]"
                        }
                        variant={runs === 4 || runs === 6 ? "default" : "outline"}
                      >
                        {runs}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {match.status === "COMPLETED" && (
              <p className="text-emerald-600 font-semibold">
                {match.result || "Match completed."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
