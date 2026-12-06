"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  Loader2,
  CalendarPlus,
  Shuffle,
  Trophy,
  Swords,
  Clock,
  MapPin,
  CalendarIcon,
  Plus,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import api from "@/lib/api";

type FixtureType = "ROUND_ROBIN" | "KNOCKOUT" | "CUSTOM" | "PLAYOFF";

interface Team {
  id: string;
  name: string;
  city: string;
}

interface GenerateFixturesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  tournamentVenue: string;
  tournamentStartDate: string;
  teams: Team[];
  onFixturesGenerated: () => void;
}

interface CustomMatch {
  teamAId: string;
  teamBId: string;
}

const fixtureTypes: { type: FixtureType; label: string; icon: typeof Shuffle; description: string }[] = [
  {
    type: "ROUND_ROBIN",
    label: "Round Robin",
    icon: Shuffle,
    description: "Every team plays against every other team once",
  },
  {
    type: "KNOCKOUT",
    label: "Knockout",
    icon: Zap,
    description: "Single elimination — lose once and you're out",
  },
  {
    type: "CUSTOM",
    label: "Custom",
    icon: Swords,
    description: "Manually select which teams face each other",
  },
  {
    type: "PLAYOFF",
    label: "Playoffs",
    icon: Trophy,
    description: "Semi-finals & final based on points table",
  },
];

export function GenerateFixturesDialog({
  open,
  onOpenChange,
  tournamentId,
  tournamentVenue,
  tournamentStartDate,
  teams,
  onFixturesGenerated,
}: GenerateFixturesDialogProps) {
  const [fixtureType, setFixtureType] = useState<FixtureType>("ROUND_ROBIN");
  const [startDate, setStartDate] = useState(
    tournamentStartDate
      ? format(new Date(tournamentStartDate), "yyyy-MM-dd")
      : format(new Date(), "yyyy-MM-dd")
  );
  const [matchTime, setMatchTime] = useState("14:00");
  const [dayGap, setDayGap] = useState(2);
  const [venue, setVenue] = useState(tournamentVenue || "");
  const [customMatches, setCustomMatches] = useState<CustomMatch[]>([
    { teamAId: "", teamBId: "" },
  ]);
  const [generating, setGenerating] = useState(false);
  const [qualifierCount, setQualifierCount] = useState(4);

  const totalRoundRobinMatches = (teams.length * (teams.length - 1)) / 2;
  const totalKnockoutMatches = Math.floor(teams.length / 2);

  const getMatchCount = () => {
    switch (fixtureType) {
      case "ROUND_ROBIN":
        return totalRoundRobinMatches;
      case "KNOCKOUT":
        return totalKnockoutMatches;
      case "CUSTOM":
        return customMatches.filter((m) => m.teamAId && m.teamBId).length;
      case "PLAYOFF":
        return qualifierCount >= 4 ? 3 : 1; // 2 semis + 1 final, or just 1 final
    }
  };

  const addCustomMatch = () => {
    setCustomMatches([...customMatches, { teamAId: "", teamBId: "" }]);
  };

  const removeCustomMatch = (index: number) => {
    setCustomMatches(customMatches.filter((_, i) => i !== index));
  };

  const updateCustomMatch = (
    index: number,
    field: "teamAId" | "teamBId",
    value: string
  ) => {
    const updated = [...customMatches];
    updated[index] = { ...updated[index], [field]: value };
    setCustomMatches(updated);
  };

  const handleGenerate = async () => {
    if (fixtureType === "CUSTOM") {
      const validMatches = customMatches.filter(
        (m) => m.teamAId && m.teamBId && m.teamAId !== m.teamBId
      );
      if (validMatches.length === 0) {
        toast.error("Add at least one valid match");
        return;
      }
    }

    setGenerating(true);
    try {
      const payload: Record<string, unknown> = {
        type: fixtureType,
        matchTime,
        dayGap,
        venue,
      };

      // For playoffs, let backend auto-schedule after the last league match
      if (fixtureType !== "PLAYOFF") {
        payload.startDate = new Date(startDate).toISOString();
      }

      if (fixtureType === "CUSTOM") {
        payload.customMatches = customMatches.filter(
          (m) => m.teamAId && m.teamBId && m.teamAId !== m.teamBId
        );
      }

      if (fixtureType === "PLAYOFF") {
        payload.qualifierCount = qualifierCount;
      }

      const { data } = await api.post(
        `/api/tournaments/${tournamentId}/generate-fixtures`,
        payload
      );

      toast.success(data.message || `Generated ${data.data.matchesCreated} fixtures!`);
      onFixturesGenerated();
      onOpenChange(false);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || "Failed to generate fixtures.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CalendarPlus className="h-5 w-5 text-emerald-500" />
            Generate Fixtures
          </DialogTitle>
          <DialogDescription>
            Choose a fixture format and customize the schedule
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          {/* ─── Fixture Type Selector ─────────────────────── */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">Format</Label>
            <div className="grid gap-2 grid-cols-2">
              {fixtureTypes.map((ft) => {
                const isSelected = fixtureType === ft.type;
                return (
                  <button
                    key={ft.type}
                    type="button"
                    onClick={() => setFixtureType(ft.type)}
                    className={`relative flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-500/5 shadow-md"
                        : "border-border hover:border-muted-foreground/30 hover:bg-muted/50"
                    }`}
                  >
                    <ft.icon
                      className={`h-6 w-6 ${
                        isSelected ? "text-emerald-500" : "text-muted-foreground"
                      }`}
                    />
                    <span
                      className={`text-sm font-semibold ${
                        isSelected ? "text-emerald-600" : ""
                      }`}
                    >
                      {ft.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground leading-tight">
                      {ft.description}
                    </span>
                    {isSelected && (
                      <div className="absolute top-2 right-2 h-2 w-2 rounded-full bg-emerald-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ─── Match Count Preview ──────────────────────── */}
          <div className="rounded-lg bg-muted/50 border p-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Matches to be generated</span>
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-sm px-3">
              {getMatchCount()} match{getMatchCount() !== 1 ? "es" : ""}
            </Badge>
          </div>

          {/* ─── Scheduling Options ──────────────────────── */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">Schedule</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground flex items-center gap-1">
                  <CalendarIcon className="h-3 w-3" />
                  {fixtureType === "PLAYOFF" ? "First Playoff Date" : "First Match Date"}
                </Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                {fixtureType === "PLAYOFF" && (
                  <p className="text-[11px] text-muted-foreground">
                    Leave as-is — auto-scheduled after the last league match
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Match Time
                </Label>
                <Input
                  type="time"
                  value={matchTime}
                  onChange={(e) => setMatchTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Days Between Matches
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={dayGap}
                  onChange={(e) => setDayGap(parseInt(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  Venue
                </Label>
                <Input
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Stadium name"
                />
              </div>
            </div>
          </div>

          {/* ─── Custom Match Pairs ──────────────────────── */}
          {fixtureType === "CUSTOM" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Match Pairs</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={addCustomMatch}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Match
                </Button>
              </div>
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {customMatches.map((match, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 rounded-lg border bg-muted/30 p-2"
                  >
                    <span className="text-xs text-muted-foreground font-mono w-6 text-center shrink-0">
                      {index + 1}
                    </span>
                    <Select
                      value={match.teamAId || ""}
                      onValueChange={(v: string | null) => { if (v) updateCustomMatch(index, "teamAId", v); }}
                    >
                      <SelectTrigger className="flex-1 h-9 text-sm">
                        <SelectValue placeholder="Team A" />
                      </SelectTrigger>
                      <SelectContent>
                        {teams.map((t) => (
                          <SelectItem
                            key={t.id}
                            value={t.id}
                            disabled={t.id === match.teamBId}
                          >
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-xs text-muted-foreground font-medium">
                      vs
                    </span>
                    <Select
                      value={match.teamBId || ""}
                      onValueChange={(v: string | null) => { if (v) updateCustomMatch(index, "teamBId", v); }}
                    >
                      <SelectTrigger className="flex-1 h-9 text-sm">
                        <SelectValue placeholder="Team B" />
                      </SelectTrigger>
                      <SelectContent>
                        {teams.map((t) => (
                          <SelectItem
                            key={t.id}
                            value={t.id}
                            disabled={t.id === match.teamAId}
                          >
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {customMatches.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive shrink-0"
                        onClick={() => removeCustomMatch(index)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── Knockout Info ────────────────────────────── */}
          {fixtureType === "KNOCKOUT" && (
            <div className="rounded-lg border bg-amber-500/5 border-amber-500/20 p-3">
              <p className="text-sm text-amber-700">
                <strong>Knockout mode</strong> will randomly seed{" "}
                {teams.length} teams into {totalKnockoutMatches} first-round
                match{totalKnockoutMatches !== 1 ? "es" : ""}.
                {teams.length % 2 !== 0 && (
                  <span className="block mt-1 text-xs">
                    ⚠️ {teams.length} is odd — one team will get a bye (not matched).
                  </span>
                )}
              </p>
            </div>
          )}

          {/* ─── Playoff Info ─────────────────────────────── */}
          {fixtureType === "PLAYOFF" && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="space-y-1.5 flex-1">
                  <Label className="text-xs text-muted-foreground">Teams Qualifying</Label>
                  <Select
                    value={String(qualifierCount)}
                    onValueChange={(v: string | null) => { if (v) setQualifierCount(parseInt(v)); }}
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">Top 2 — Final only</SelectItem>
                      <SelectItem value="4">Top 4 — Semi-finals + Final</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-lg border bg-violet-500/5 border-violet-500/20 p-4 space-y-3">
                <p className="text-sm font-semibold text-violet-700 flex items-center gap-1.5">
                  <Trophy className="h-4 w-4" />
                  Playoff Bracket
                </p>
                {qualifierCount >= 4 ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-xs">SF 1</Badge>
                      <span className="text-muted-foreground">
                        1st Place <span className="text-foreground font-medium">vs</span> 4th Place
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-xs">SF 2</Badge>
                      <span className="text-muted-foreground">
                        2nd Place <span className="text-foreground font-medium">vs</span> 3rd Place
                      </span>
                    </div>
                    <div className="border-t pt-2 flex items-center gap-2">
                      <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-xs">Final</Badge>
                      <span className="text-muted-foreground">
                        Winner SF1 <span className="text-foreground font-medium">vs</span> Winner SF2
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      ℹ️ Teams are seeded from the current points table. The final uses placeholder teams — update after semi-final results.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-xs">Final</Badge>
                      <span className="text-muted-foreground">
                        1st Place <span className="text-foreground font-medium">vs</span> 2nd Place
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {teams.length < qualifierCount && (
                <div className="rounded-lg border bg-rose-500/5 border-rose-500/20 p-3">
                  <p className="text-sm text-rose-600">
                    ⚠️ You have {teams.length} teams but need at least {qualifierCount} teams with completed league matches.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ─── Actions ─────────────────────────────────── */}
          <div className="flex justify-end gap-3 pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating || teams.length < 2}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 min-w-[160px]"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trophy className="h-4 w-4" />
              )}
              Generate {getMatchCount()} Match{getMatchCount() !== 1 ? "es" : ""}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
