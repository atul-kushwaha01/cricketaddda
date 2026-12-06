"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Trophy,
  Plus,
  Search,
  MapPin,
  Calendar,
  Users,
  Swords,
  Loader2,
  BarChart3,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { Tournament, PaginatedResponse } from "@/types";

const statusColors: Record<string, string> = {
  UPCOMING: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  ONGOING: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  COMPLETED: "bg-slate-500/10 text-slate-600 border-slate-500/20",
};

export default function TournamentsPage() {
  const { data: session } = useSession();
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "ADMIN";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [formatFilter, setFormatFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["tournaments", search, status, formatFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: "9" });
      if (search.trim()) params.set("search", search.trim());
      if (status !== "ALL") params.set("status", status);
      if (formatFilter !== "ALL") params.set("format", formatFilter);
      const res = await api.get<PaginatedResponse<Tournament>>(
        `/api/tournaments?${params.toString()}`
      );
      return res.data;
    },
  });

  const tournaments = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tournaments</h1>
          <p className="text-sm text-muted-foreground">
            Browse cricket tournaments, points tables, and fixtures
          </p>
        </div>
        {isAdmin && (
          <Link href="/tournaments/create">
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
              <Plus className="h-4 w-4" />
              Create Tournament
            </Button>
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tournaments..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            if (v) {
              setStatus(v);
              setPage(1);
            }
          }}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="UPCOMING">Upcoming</SelectItem>
            <SelectItem value="ONGOING">Ongoing</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={formatFilter}
          onValueChange={(v) => {
            if (v) {
              setFormatFilter(v);
              setPage(1);
            }
          }}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Format" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Formats</SelectItem>
            <SelectItem value="T20">T20</SelectItem>
            <SelectItem value="ODI">ODI</SelectItem>
            <SelectItem value="TEST">TEST</SelectItem>
            <SelectItem value="CUSTOM">CUSTOM</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : tournaments.length === 0 ? (
        <Card className="p-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
          <p className="font-medium">No tournaments found</p>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdmin
              ? "Create your first tournament to get started."
              : "Try adjusting your search or filters."}
          </p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => (
              <Card
                key={t.id}
                className="flex flex-col justify-between transition-all hover:shadow-md hover:border-emerald-500/30"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="outline" className={statusColors[t.status]}>
                      {t.status}
                    </Badge>
                    <Badge variant="secondary">
                      {t.format} · {t.overs} ov
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 text-lg">
                    <Link
                      href={`/tournaments/${t.id}`}
                      className="hover:text-emerald-600 transition-colors"
                    >
                      {t.name}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.venue}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0" />
                    <span>
                      {format(new Date(t.startDate), "MMM d")} –{" "}
                      {format(new Date(t.endDate), "MMM d, yyyy")}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      {t._count?.teams ?? 0} Teams
                    </span>
                    <span className="flex items-center gap-1">
                      <Swords className="h-4 w-4" />
                      {t._count?.matches ?? 0} Matches
                    </span>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Link href={`/tournaments/${t.id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        View Details
                      </Button>
                    </Link>
                    <Link href={`/tournaments/${t.id}/analytics`}>
                      <Button variant="ghost" size="sm" title="Analytics">
                        <BarChart3 className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Page {page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
