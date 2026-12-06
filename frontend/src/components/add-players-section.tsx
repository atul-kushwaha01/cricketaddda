"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  Loader2,
  Pencil,
  Trash2,
  Upload,
  Users,
  FileText,
  X,
  Search,
  Hash,
  UserPlus,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { createPlayerSchema, type CreatePlayerValues } from "@/lib/validations";
import type { Player, ApiResponse, UploadResponse } from "@/types";

interface AddPlayersSectionProps {
  teamId: string;
  teamName: string;
  onPlayersChanged?: () => void;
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

type AddMode = "single" | "bulk" | "uid";

interface FoundProfile {
  id: string;
  uid: string;
  name: string;
  photoUrl: string | null;
  city: string | null;
  jerseyNo: number | null;
  role: string | null;
  teamId: string | null;
  team: { id: string; name: string } | null;
}

export function AddPlayersSection({
  teamId,
  teamName,
  onPlayersChanged,
}: AddPlayersSectionProps) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>("single");
  const [bulkText, setBulkText] = useState("");
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // UID search state
  const [uidInput, setUidInput] = useState("");
  const [uidSearching, setUidSearching] = useState(false);
  const [foundProfile, setFoundProfile] = useState<FoundProfile | null>(null);
  const [uidNotFound, setUidNotFound] = useState(false);
  const [uidAdding, setUidAdding] = useState(false);
  const [uidAddSuccess, setUidAddSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    trigger,
    watch,
  } = useForm<CreatePlayerValues>({
    resolver: zodResolver(createPlayerSchema),
  });

  const selectedRole = watch("role");

  const fetchPlayers = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get<ApiResponse<Player[]>>(
        `/api/teams/${teamId}/players`
      );
      setPlayers(data.data);
    } catch {
      setPlayers([]);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    fetchPlayers();
  }, [fetchPlayers]);

  const uploadPhoto = async (file: File) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("Only JPG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB.");
      return;
    }
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await api.post<UploadResponse>("/api/upload/image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPhotoUrl(data.data.url);
      setValue("photoUrl", data.data.url);
      toast.success("Photo uploaded!");
    } catch {
      toast.error("Failed to upload photo.");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (data: CreatePlayerValues) => {
    try {
      setSubmitting(true);
      const payload = { ...data, photoUrl: photoUrl || undefined };
      await api.post(`/api/teams/${teamId}/players`, payload);
      toast.success("Player added!");
      reset();
      setPhotoUrl(null);
      fetchPlayers();
      onPlayersChanged?.();
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : "Failed to add player";
      toast.error(message || "Failed to add player");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (playerId: string) => {
    if (!confirm("Remove this player from the team?")) return;
    try {
      await api.delete(`/api/players/${playerId}`);
      toast.success("Player removed.");
      fetchPlayers();
      onPlayersChanged?.();
    } catch {
      toast.error("Failed to remove player.");
    }
  };

  const handleEditSubmit = async () => {
    if (!editingPlayer) return;
    try {
      setSubmitting(true);
      await api.put(`/api/players/${editingPlayer.id}`, {
        name: editingPlayer.name,
        role: editingPlayer.role,
        jerseyNo: editingPlayer.jerseyNo,
      });
      toast.success("Player updated!");
      setEditDialogOpen(false);
      setEditingPlayer(null);
      fetchPlayers();
      onPlayersChanged?.();
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : "Failed to update player";
      toast.error(message || "Failed to update player");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkAdd = async () => {
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error("Enter at least one player.");
      return;
    }

    setBulkSubmitting(true);
    let added = 0;
    const errors: string[] = [];

    for (const line of lines) {
      const parts = line.split(",").map((p) => p.trim());
      if (parts.length < 3) {
        errors.push(`Invalid format: "${line}" — expected: Name, Role, JerseyNo`);
        continue;
      }

      const [name, roleRaw, jerseyRaw] = parts;
      const role = roleRaw.toUpperCase().replace(/[\s-]/g, "_");
      const jerseyNo = parseInt(jerseyRaw, 10);

      const validRoles = ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"];
      if (!validRoles.includes(role)) {
        errors.push(`Invalid role "${roleRaw}" for "${name}"`);
        continue;
      }
      if (isNaN(jerseyNo)) {
        errors.push(`Invalid jersey number "${jerseyRaw}" for "${name}"`);
        continue;
      }

      try {
        await api.post(`/api/teams/${teamId}/players`, {
          name,
          role,
          jerseyNo,
        });
        added++;
      } catch {
        errors.push(`Failed to add "${name}"`);
      }
    }

    if (added > 0) {
      toast.success(`Added ${added} player${added > 1 ? "s" : ""}`);
      fetchPlayers();
      onPlayersChanged?.();
    }
    if (errors.length > 0) {
      toast.error(errors.join("\n"));
    }
    if (added > 0 && errors.length === 0) {
      setBulkText("");
      setAddMode("single");
    }
    setBulkSubmitting(false);
  };

  // UID search handlers
  const handleUidSearch = async () => {
    const trimmed = uidInput.trim();
    if (!trimmed) {
      toast.error("Please enter a Player UID");
      return;
    }

    setUidSearching(true);
    setFoundProfile(null);
    setUidNotFound(false);
    setUidAddSuccess(false);

    try {
      const res = await api.get(`/api/players/uid/${trimmed}`);
      setFoundProfile(res.data.data.player);
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { message?: string } } };
      if (err.response?.status === 404) {
        setUidNotFound(true);
      } else {
        toast.error(err.response?.data?.message || "Failed to look up player");
      }
    } finally {
      setUidSearching(false);
    }
  };

  const handleAddByUid = async () => {
    if (!foundProfile) return;

    setUidAdding(true);
    try {
      await api.post(`/api/teams/${teamId}/players/profile`, {
        uid: foundProfile.uid,
      });
      toast.success(`${foundProfile.name} added to ${teamName}!`);
      setUidAddSuccess(true);
      setFoundProfile(null);
      setUidInput("");
      fetchPlayers();
      onPlayersChanged?.();
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { message?: string } } };
      if (err.response?.status === 409) {
        toast.error("This player is already assigned to a team.");
      } else {
        toast.error(err.response?.data?.message || "Failed to add player to team");
      }
    } finally {
      setUidAdding(false);
    }
  };

  return (
    <Card className="border-0 shadow-lg shadow-black/5">
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Users className="h-5 w-5 text-emerald-500" />
          Players — {teamName}
        </CardTitle>
        <div className="flex gap-1.5">
          <Button
            variant={addMode === "single" ? "default" : "outline"}
            size="sm"
            className={`gap-1.5 ${addMode === "single" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
            onClick={() => setAddMode("single")}
          >
            <Plus className="h-3.5 w-3.5" />
            Single
          </Button>
          <Button
            variant={addMode === "bulk" ? "default" : "outline"}
            size="sm"
            className={`gap-1.5 ${addMode === "bulk" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
            onClick={() => setAddMode("bulk")}
          >
            <FileText className="h-3.5 w-3.5" />
            Bulk
          </Button>
          <Button
            variant={addMode === "uid" ? "default" : "outline"}
            size="sm"
            className={`gap-1.5 ${addMode === "uid" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
            onClick={() => { setAddMode("uid"); setFoundProfile(null); setUidNotFound(false); setUidAddSuccess(false); }}
          >
            <Hash className="h-3.5 w-3.5" />
            UID
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add Player Form */}
        {addMode === "uid" ? (
          <div className="space-y-4 rounded-lg border p-4 bg-muted/30">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Add Registered Player by UID</Label>
              <p className="text-xs text-muted-foreground">
                Search for a player who has registered on CricFlow using their unique UID.
                The player will be linked to this team with their existing profile.
              </p>
            </div>

            <div className="flex gap-3">
              <div className="relative flex-1">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={uidInput}
                  onChange={(e) => { setUidInput(e.target.value); setUidNotFound(false); setUidAddSuccess(false); }}
                  placeholder="Enter Player UID (e.g. clxyz...)"
                  className="pl-10 font-mono"
                  onKeyDown={(e) => e.key === "Enter" && handleUidSearch()}
                />
              </div>
              <Button
                onClick={handleUidSearch}
                disabled={uidSearching || !uidInput.trim()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 min-w-[110px]"
              >
                {uidSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Search
              </Button>
            </div>

            {/* Success message */}
            {uidAddSuccess && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                <p className="text-sm text-emerald-700">Player added successfully! Search for another UID to add more.</p>
              </div>
            )}

            {/* Not found */}
            {uidNotFound && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-destructive">Player Not Found</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    No registered player with UID &quot;{uidInput.trim()}&quot;. Check the UID and try again.
                  </p>
                </div>
              </div>
            )}

            {/* Found player profile */}
            {foundProfile && (
              <div className="rounded-lg border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {foundProfile.photoUrl ? (
                      <img
                        src={foundProfile.photoUrl}
                        alt={foundProfile.name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-sm font-bold text-emerald-600">
                        {foundProfile.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold">{foundProfile.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="secondary" className="font-mono text-[10px] tracking-wider">
                          {foundProfile.uid}
                        </Badge>
                        {foundProfile.role && (
                          <Badge variant="outline" className="text-[10px]">
                            {foundProfile.role.replace(/_/g, " ")}
                          </Badge>
                        )}
                        {foundProfile.city && (
                          <span className="text-xs text-muted-foreground">{foundProfile.city}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                    onClick={handleAddByUid}
                    disabled={uidAdding || !!foundProfile.teamId}
                  >
                    {uidAdding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    Add to Team
                  </Button>
                </div>

                {foundProfile.teamId && (
                  <div className="flex items-center gap-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                    <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <p className="text-xs text-amber-700">
                      This player is already in team: <strong>{foundProfile.team?.name ?? "Unknown"}</strong>. They must be removed from that team first.
                    </p>
                  </div>
                )}

                {foundProfile.jerseyNo && (
                  <p className="text-xs text-muted-foreground">
                    Jersey #{foundProfile.jerseyNo}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : addMode === "bulk" ? (
          <div className="space-y-3 rounded-lg border p-4 bg-muted/30">
            <div className="space-y-2">
              <Label>Bulk Add Players</Label>
              <p className="text-xs text-muted-foreground">
                One player per line: <code>Name, Role, JerseyNo</code>
                <br />
                Roles: Batsman, Bowler, All_Rounder, Wicket_Keeper
              </p>
              <Textarea
                rows={5}
                placeholder={`Virat Kohli, Batsman, 18\nJasprit Bumrah, Bowler, 93\nRavindra Jadeja, All_Rounder, 8`}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />
            </div>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              onClick={handleBulkAdd}
              disabled={bulkSubmitting}
            >
              {bulkSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Add All Players
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4 rounded-lg border p-4 bg-muted/30"
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Name */}
              <div className="space-y-1.5">
                <Label htmlFor="player-name">Name</Label>
                <Input
                  id="player-name"
                  placeholder="Player name"
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              {/* Role */}
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={selectedRole ?? ""}
                  onValueChange={(v) => {
                    if (v) {
                      setValue("role", v as CreatePlayerValues["role"]);
                      trigger("role");
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BATSMAN">Batsman</SelectItem>
                    <SelectItem value="BOWLER">Bowler</SelectItem>
                    <SelectItem value="ALL_ROUNDER">All-Rounder</SelectItem>
                    <SelectItem value="WICKET_KEEPER">Wicket Keeper</SelectItem>
                  </SelectContent>
                </Select>
                {errors.role && (
                  <p className="text-xs text-destructive">{errors.role.message}</p>
                )}
              </div>

              {/* Jersey Number */}
              <div className="space-y-1.5">
                <Label htmlFor="player-jersey">Jersey #</Label>
                <Input
                  id="player-jersey"
                  type="number"
                  min={0}
                  max={999}
                  placeholder="18"
                  {...register("jerseyNo", { valueAsNumber: true })}
                />
                {errors.jerseyNo && (
                  <p className="text-xs text-destructive">{errors.jerseyNo.message}</p>
                )}
              </div>

              {/* Photo Upload */}
              <div className="space-y-1.5">
                <Label>Photo</Label>
                <div className="flex items-center gap-2">
                  {photoUrl ? (
                    <div className="relative h-9 w-9 rounded-full overflow-hidden border flex-shrink-0">
                      <img src={photoUrl} alt="Player" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoUrl(null);
                          setValue("photoUrl", undefined);
                        }}
                        className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                      >
                        <X className="h-3 w-3 text-white" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploading ? "Uploading..." : "Upload"}
                    </Button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadPhoto(file);
                    }}
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              disabled={submitting || uploading}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add Player
            </Button>
          </form>
        )}

        {/* Players Table */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : players.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No players added yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {players.map((player) => (
                  <TableRow key={player.id}>
                    <TableCell className="font-bold text-muted-foreground">
                      {player.jerseyNo}
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        {player.photoUrl ? (
                          <img
                            src={player.photoUrl}
                            alt={player.name}
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground">
                            {player.name.charAt(0)}
                          </div>
                        )}
                        {player.name}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={roleBadgeColors[player.role]}>
                        {roleLabels[player.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => {
                            setEditingPlayer({ ...player });
                            setEditDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(player.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Edit Player Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Edit Player</DialogTitle>
              <DialogDescription>
                Update player details
              </DialogDescription>
            </DialogHeader>
            {editingPlayer && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={editingPlayer.name}
                    onChange={(e) =>
                      setEditingPlayer({ ...editingPlayer, name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={editingPlayer.role}
                    onValueChange={(v) => {
                      if (v) {
                        setEditingPlayer({
                          ...editingPlayer,
                          role: v as Player["role"],
                        });
                      }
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
                <div className="space-y-2">
                  <Label>Jersey #</Label>
                  <Input
                    type="number"
                    min={0}
                    max={999}
                    value={editingPlayer.jerseyNo}
                    onChange={(e) =>
                      setEditingPlayer({
                        ...editingPlayer,
                        jerseyNo: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                    onClick={handleEditSubmit}
                    disabled={submitting}
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
