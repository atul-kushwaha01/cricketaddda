"use client";

import { useState } from "react";
import { Search, Loader2, User, Hash, MapPin, AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/lib/api";
import type { PlayerProfileData } from "@/types";

export default function LookupPlayerPage() {
  const [uid, setUid] = useState("");
  const [loading, setLoading] = useState(false);
  const [player, setPlayer] = useState<PlayerProfileData | null>(null);
  const [notFound, setNotFound] = useState(false);

  const handleSearch = async () => {
    const trimmed = uid.trim();
    if (!trimmed) {
      toast.error("Enter a Player UID");
      return;
    }

    setLoading(true);
    setPlayer(null);
    setNotFound(false);

    try {
      const res = await api.get(`/api/players/uid/${encodeURIComponent(trimmed)}`);
      setPlayer(res.data.data.player as PlayerProfileData);
    } catch (err: unknown) {
      const status =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { status?: number } }).response?.status
          : null;
      if (status === 404) {
        setNotFound(true);
      } else {
        toast.error("Failed to look up player");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Search className="h-6 w-6 text-emerald-500" />
            Find Player by UID
          </h1>
          <p className="text-sm text-muted-foreground">
            Look up any registered player profile and career statistics
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Enter Player UID"
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button
                onClick={handleSearch}
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Search
              </Button>
            </div>

            {notFound && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                No player found with UID &quot;{uid.trim()}&quot;.
              </div>
            )}

            {player && (
              <Card className="border-emerald-500/20">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                      <User className="h-6 w-6 text-emerald-600" />
                    </div>
                    <div>
                      <p>{player.name}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <Badge variant="secondary" className="font-mono text-xs">
                          <Hash className="h-3 w-3 mr-1" />
                          {player.uid}
                        </Badge>
                        {player.role && (
                          <Badge variant="outline">
                            {player.role.replace(/_/g, " ")}
                          </Badge>
                        )}
                        {player.city && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {player.city}
                          </span>
                        )}
                      </div>
                    </div>
                  </CardTitle>
                </CardHeader>
                {player.stats && (
                  <CardContent className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.matchesPlayed}</p>
                      <p className="text-[10px] text-muted-foreground">MATCHES</p>
                    </div>
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.totalRuns}</p>
                      <p className="text-[10px] text-muted-foreground">RUNS</p>
                    </div>
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.battingAvg}</p>
                      <p className="text-[10px] text-muted-foreground">AVG</p>
                    </div>
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.wickets}</p>
                      <p className="text-[10px] text-muted-foreground">WICKETS</p>
                    </div>
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.catches}</p>
                      <p className="text-[10px] text-muted-foreground">CATCHES</p>
                    </div>
                    <div className="rounded-lg border p-2">
                      <p className="text-sm font-bold">{player.stats.strikeRate}</p>
                      <p className="text-[10px] text-muted-foreground">SR</p>
                    </div>
                  </CardContent>
                )}
              </Card>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
