"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Trophy } from "lucide-react";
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
import {
  createTournamentSchema,
  type CreateTournamentValues,
} from "@/lib/validations";
import type { Tournament, ApiResponse } from "@/types";

const formatOversMap: Record<CreateTournamentValues["format"], number> = {
  T20: 20,
  ODI: 50,
  TEST: 90,
  CUSTOM: 10,
};

export default function CreateTournamentPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateTournamentValues>({
    resolver: zodResolver(createTournamentSchema),
    defaultValues: {
      format: "T20",
      overs: 20,
    },
  });

  const format = watch("format");

  const onSubmit = async (values: CreateTournamentValues) => {
    setSubmitting(true);
    try {
      const res = await api.post<ApiResponse<Tournament>>("/api/tournaments", {
        ...values,
        startDate: new Date(values.startDate).toISOString(),
        endDate: new Date(values.endDate).toISOString(),
      });
      toast.success("Tournament created!");
      router.push(`/tournaments/${res.data.data.id}`);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data
              ?.message
          : "Failed to create tournament";
      toast.error(message || "Failed to create tournament");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tournaments
        </Link>

        <Card className="border-0 shadow-lg shadow-black/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Trophy className="h-5 w-5 text-emerald-500" />
              Create Tournament
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Tournament Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. Premier League 2026"
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Format</Label>
                  <Select
                    value={format}
                    onValueChange={(v) => {
                      if (
                        v === "T20" ||
                        v === "ODI" ||
                        v === "TEST" ||
                        v === "CUSTOM"
                      ) {
                        setValue("format", v);
                        setValue("overs", formatOversMap[v]);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="T20">T20 (20 Overs)</SelectItem>
                      <SelectItem value="ODI">ODI (50 Overs)</SelectItem>
                      <SelectItem value="TEST">Test (90 Overs)</SelectItem>
                      <SelectItem value="CUSTOM">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.format && (
                    <p className="text-xs text-destructive">
                      {errors.format.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="overs">Overs per Innings</Label>
                  <Input
                    id="overs"
                    type="number"
                    min={1}
                    max={90}
                    {...register("overs", { valueAsNumber: true })}
                  />
                  {errors.overs && (
                    <p className="text-xs text-destructive">
                      {errors.overs.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input id="startDate" type="date" {...register("startDate")} />
                  {errors.startDate && (
                    <p className="text-xs text-destructive">
                      {errors.startDate.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input id="endDate" type="date" {...register("endDate")} />
                  {errors.endDate && (
                    <p className="text-xs text-destructive">
                      {errors.endDate.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="venue">Venue</Label>
                <Input
                  id="venue"
                  placeholder="e.g. Wankhede Stadium, Mumbai"
                  {...register("venue")}
                />
                {errors.venue && (
                  <p className="text-xs text-destructive">{errors.venue.message}</p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Link href="/tournaments">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  disabled={submitting}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Tournament
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
