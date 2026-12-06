"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Upload, Loader2, ImageIcon, X } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/lib/api";
import { createTeamSchema, type CreateTeamValues } from "@/lib/validations";
import type { Team, ApiResponse, UploadResponse } from "@/types";

interface AddTeamDialogProps {
  tournamentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTeamAdded: (team: Team) => void;
}

export function AddTeamDialog({
  tournamentId,
  open,
  onOpenChange,
  onTeamAdded,
}: AddTeamDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<CreateTeamValues>({
    resolver: zodResolver(createTeamSchema),
  });

  const uploadFile = async (file: File) => {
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
      setLogoUrl(data.data.url);
      setLogoPreview(data.data.url);
      setValue("logoUrl", data.data.url);
      toast.success("Logo uploaded!");
    } catch {
      toast.error("Failed to upload image.");
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  const removeLogo = () => {
    setLogoUrl(null);
    setLogoPreview(null);
    setValue("logoUrl", undefined);
  };

  const onSubmit = async (data: CreateTeamValues) => {
    try {
      setSubmitting(true);
      const payload = { ...data, logoUrl: logoUrl || undefined };
      const res = await api.post<ApiResponse<Team>>(
        `/api/tournaments/${tournamentId}/teams`,
        payload
      );
      toast.success("Team added successfully!");
      reset();
      setLogoUrl(null);
      setLogoPreview(null);
      onTeamAdded(res.data.data);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : "Failed to add team";
      toast.error(message || "Failed to add team");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Team</DialogTitle>
          <DialogDescription>
            Add a new team to this tournament
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Team Name */}
          <div className="space-y-2">
            <Label htmlFor="team-name">Team Name</Label>
            <Input
              id="team-name"
              placeholder="e.g. Mumbai Indians"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          {/* City */}
          <div className="space-y-2">
            <Label htmlFor="team-city">City</Label>
            <Input
              id="team-city"
              placeholder="e.g. Mumbai"
              {...register("city")}
            />
            {errors.city && (
              <p className="text-sm text-destructive">{errors.city.message}</p>
            )}
          </div>

          {/* Logo Upload */}
          <div className="space-y-2">
            <Label>Team Logo (optional)</Label>
            {logoPreview ? (
              <div className="relative w-24 h-24 rounded-xl border overflow-hidden group">
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={removeLogo}
                  className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-5 w-5 text-white" />
                </button>
              </div>
            ) : (
              <div
                className={`relative rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? "border-emerald-500 bg-emerald-500/5"
                    : "border-muted-foreground/20 hover:border-muted-foreground/40"
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="p-3 rounded-xl bg-muted">
                      {dragActive ? (
                        <Upload className="h-6 w-6 text-emerald-500" />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        Drop an image or click to browse
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        JPG, PNG or WebP, max 5MB
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              disabled={submitting || uploading}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Add Team
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
