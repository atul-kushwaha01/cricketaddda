"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserCircle, Loader2, Save, Hash } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import api from "@/lib/api";
import type { ApiResponse, PlayerProfileData, PlayerRole } from "@/types";

export default function PlayerProfilePage() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading, error } = useQuery({
    queryKey: ["my-player-profile"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ profile: PlayerProfileData }>>(
        "/api/players/profile/me"
      );
      return res.data.data.profile;
    },
    retry: false,
  });

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [jerseyNo, setJerseyNo] = useState("");
  const [role, setRole] = useState<PlayerRole>("BATSMAN");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setCity(profile.city || "");
      setJerseyNo(profile.jerseyNo !== null ? String(profile.jerseyNo) : "");
      setRole(profile.role || "BATSMAN");
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch("/api/players/profile/me", {
        name: name.trim(),
        city: city.trim() || null,
        jerseyNo: jerseyNo ? parseInt(jerseyNo, 10) : null,
        role,
      });
      toast.success("Profile updated!");
      queryClient.invalidateQueries({ queryKey: ["my-player-profile"] });
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <UserCircle className="h-6 w-6 text-emerald-500" />
          My Player Profile
        </h1>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : error || !profile ? (
          <Card className="p-8 text-center space-y-3">
            <p className="font-medium">No player profile found</p>
            <Link href="/players/profile/setup">
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Set Up Profile
              </Button>
            </Link>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{profile.name}</CardTitle>
                  <Badge variant="secondary" className="font-mono text-xs gap-1">
                    <Hash className="h-3 w-3" />
                    {profile.uid}
                  </Badge>
                </div>
                {profile.team && (
                  <p className="text-sm text-muted-foreground">
                    Team: <strong>{profile.team.name}</strong> ({profile.team.tournament.name})
                  </p>
                )}
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-name">Name</Label>
                      <Input
                        id="prof-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-city">City</Label>
                      <Input
                        id="prof-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Role</Label>
                      <Select
                        value={role}
                        onValueChange={(v) => {
                          if (v) setRole(v as PlayerRole);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="BATSMAN">Batsman</SelectItem>
                          <SelectItem value="BOWLER">Bowler</SelectItem>
                          <SelectItem value="ALL_ROUNDER">All-Rounder</SelectItem>
                          <SelectItem value="WICKET_KEEPER">Wicket Keeper</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-jersey">Jersey #</Label>
                      <Input
                        id="prof-jersey"
                        type="number"
                        min={0}
                        max={999}
                        value={jerseyNo}
                        onChange={(e) => setJerseyNo(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Profile
                  </Button>
                </form>
              </CardContent>
            </Card>

            {profile.stats && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Career Statistics</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-lg border p-3">
                    <p className="text-xl font-bold">{profile.stats.matchesPlayed}</p>
                    <p className="text-xs text-muted-foreground">Matches</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xl font-bold">{profile.stats.totalRuns}</p>
                    <p className="text-xs text-muted-foreground">Runs</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xl font-bold">{profile.stats.wickets}</p>
                    <p className="text-xs text-muted-foreground">Wickets</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xl font-bold">{profile.stats.catches}</p>
                    <p className="text-xs text-muted-foreground">Catches</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
