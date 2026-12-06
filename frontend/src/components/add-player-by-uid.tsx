"use client";

import { useState } from "react";
import {
  Search,
  Loader2,
  UserPlus,
  User,
  MapPin,
  Trophy,
  Target,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Shirt,
  Hash,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import api from "@/lib/api";
import type { PlayerProfileData } from "@/types";

interface AddPlayerByUIDProps {
  teamId: string;
  teamName: string;
  onPlayerAdded?: () => void;
}

const roleLabels: Record<string, string> = {
  BATSMAN: "Batsman",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-Rounder",
  WICKET_KEEPER: "Wicket Keeper",
};

const roleBadgeColors: Record<string, string> = {
  BATSMAN: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  BOWLER: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  ALL_ROUNDER: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  WICKET_KEEPER: "bg-amber-500/10 text-amber-600 border-amber-500/20",
};

export function AddPlayerByUID({
  teamId,
  teamName,
  onPlayerAdded,
}: AddPlayerByUIDProps) {
  const [uid, setUid] = useState("");
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [player, setPlayer] = useState<PlayerProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const handleSearch = async () => {
    const trimmed = uid.trim();
    if (!trimmed) {
      toast.error("Please enter a Player UID.");
      return;
    }

    setSearching(true);
    setPlayer(null);
    setError(null);
    setAdded(false);

    try {
      const res = await api.get(`/api/players/uid/${encodeURIComponent(trimmed)}`);
      setPlayer(res.data.data.player as PlayerProfileData);
    } catch (err: unknown) {
      const status =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { status?: number } }).response?.status
          : null;
      if (status === 404) {
        setError("No player found with this UID.");
      } else {
        setError("Failed to search for player.");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleAdd = async () => {
    if (!player) return;

    setAdding(true);
    try {
      await api.post(`/api/teams/${teamId}/players/profile`, {
        uid: player.uid,
      });
      setAdded(true);
      toast.success(`${player.name} added to ${teamName}!`);
      onPlayerAdded?.();
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : "Failed to add player";
      toast.error(message || "Failed to add player to team.");
    } finally {
      setAdding(false);
    }
  };

  const stats = player?.stats;

  return (
    <Card className="border-0 shadow-lg shadow-black/5">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-emerald-500" />
          Add Player by UID — {teamName}
        </CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="pt-5 space-y-5">
        {/* Search Bar */}
        <div className="flex gap-2">
          <div className="flex-1">
            <Label htmlFor="player-uid-search" className="sr-only">
              Player UID
            </Label>
            <Input
              id="player-uid-search"
              placeholder="Enter Player UID (e.g. clxyz...)"
              value={uid}
              onChange={(e) => {
                setUid(e.target.value);
                setError(null);
                setPlayer(null);
                setAdded(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
          </div>
          <Button
            onClick={handleSearch}
            disabled={searching || !uid.trim()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
          >
            {searching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Search
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <div className="flex items-center gap-2 text-destructive bg-destructive/5 rounded-lg p-3">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* Player Card */}
        {player && (
          <div className="rounded-xl border bg-gradient-to-r from-emerald-500/5 to-teal-500/5 p-5 space-y-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {/* Player Info */}
            <div className="flex items-start gap-4">
              {player.photoUrl ? (
                <img
                  src={player.photoUrl}
                  alt={player.name}
                  className="h-16 w-16 rounded-xl object-cover border shadow"
                />
              ) : (
                <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow">
                  <User className="h-8 w-8 text-white" />
                </div>
              )}
              <div className="flex-1">
                <h3 className="text-lg font-bold">{player.name}</h3>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {player.role && (
                    <Badge
                      variant="outline"
                      className={roleBadgeColors[player.role]}
                    >
                      {roleLabels[player.role]}
                    </Badge>
                  )}
                  {player.jerseyNo !== null && (
                    <Badge variant="secondary" className="gap-1">
                      <Shirt className="h-3 w-3" />#{player.jerseyNo}
                    </Badge>
                  )}
                  {player.city && (
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {player.city}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Hash className="h-3 w-3 text-emerald-500" />
                  <span className="text-xs font-mono text-emerald-600">
                    {player.uid}
                  </span>
                </div>
              </div>
            </div>

            {/* Key Stats */}
            {stats && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                <MiniStat
                  label="Matches"
                  value={stats.matchesPlayed}
                  icon={Trophy}
                />
                <MiniStat
                  label="Runs"
                  value={stats.totalRuns}
                  icon={TrendingUp}
                />
                <MiniStat
                  label="Avg"
                  value={stats.battingAvg.toFixed(1)}
                  icon={Target}
                />
                <MiniStat
                  label="Wickets"
                  value={stats.wickets}
                  icon={Target}
                />
                <MiniStat
                  label="Catches"
                  value={stats.catches}
                  icon={Target}
                />
                <MiniStat
                  label="SR"
                  value={stats.strikeRate.toFixed(1)}
                  icon={TrendingUp}
                />
              </div>
            )}

            {/* Already in team warning */}
            {player.teamId && !added && (
              <div className="flex items-center gap-2 text-amber-600 bg-amber-500/10 rounded-lg p-3">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="text-sm">
                  This player is already assigned to team{" "}
                  <strong>{player.team?.name}</strong>. Remove them first before
                  adding to another team.
                </p>
              </div>
            )}

            {/* Success */}
            {added && (
              <div className="flex items-center gap-2 text-emerald-600 bg-emerald-500/10 rounded-lg p-3">
                <CheckCircle className="h-4 w-4 shrink-0" />
                <p className="text-sm font-medium">
                  Player added to {teamName} successfully!
                </p>
              </div>
            )}

            {/* Add Button */}
            {!added && (
              <Button
                onClick={handleAdd}
                disabled={adding || !!player.teamId}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2 h-11"
              >
                {adding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {adding ? "Adding..." : `Add to ${teamName}`}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-lg bg-background border p-2.5 text-center">
      <div className="flex items-center justify-center mb-1">
        <Icon className="h-3 w-3 text-muted-foreground" />
      </div>
      <p className="text-sm font-bold">{value}</p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
        {label}
      </p>
    </div>
  );
}
