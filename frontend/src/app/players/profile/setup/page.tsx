"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import api from "@/lib/api";
import type { PlayerRole } from "@/types";

export default function PlayerProfileSetupPage() {
  const router = useRouter();
  const { data: session } = useSession();

  const [name, setName] = useState(session?.user?.name || "");
  const [city, setCity] = useState("");
  const [jerseyNo, setJerseyNo] = useState("");
  const [role, setRole] = useState<PlayerRole>("BATSMAN");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Profile may already exist via ensurePlayerProfile on register/login; update if so
      await api.patch("/api/players/profile/me", {
        name: name.trim() || session?.user?.name || "Player",
        city: city.trim() || null,
        jerseyNo: jerseyNo ? parseInt(jerseyNo, 10) : null,
        role,
      });
      toast.success("Player profile saved!");
      router.push("/players/profile");
    } catch {
      try {
        await api.post("/api/players/profile", {
          name: name.trim() || session?.user?.name || "Player",
          city: city.trim() || null,
          jerseyNo: jerseyNo ? parseInt(jerseyNo, 10) : null,
          role,
        });
        toast.success("Player profile created!");
        router.push("/players/profile");
      } catch {
        toast.error("Failed to save player profile");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-lg mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-emerald-500" />
              Complete Player Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="setup-name">Display Name</Label>
                <Input
                  id="setup-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-city">City</Label>
                <Input
                  id="setup-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Mumbai"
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
                <Label htmlFor="setup-jersey">Jersey Number</Label>
                <Input
                  id="setup-jersey"
                  type="number"
                  min={0}
                  max={999}
                  value={jerseyNo}
                  onChange={(e) => setJerseyNo(e.target.value)}
                  placeholder="18"
                />
              </div>
              <Button
                type="submit"
                disabled={saving}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Continue to Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
