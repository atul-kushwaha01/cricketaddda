"use client";

import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Trophy,
  Radio,
  Users,
  TrendingUp,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import api from "@/lib/api";
import type { Tournament, Match, PaginatedResponse, ApiResponse } from "@/types";

function StatCard({
  icon: Icon,
  label,
  value,
  href,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  href: string;
  color: string;
}) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-xl border bg-card p-6 transition-all duration-300 hover:shadow-lg hover:border-emerald-500/30"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
        </div>
        <div
          className={`rounded-lg p-2.5 ${color} transition-transform duration-300 group-hover:scale-110`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1 text-sm text-muted-foreground group-hover:text-emerald-600 transition-colors">
        <span>View details</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const { data: session } = useSession();

  const { data: tournamentsData } = useQuery({
    queryKey: ["dashboard-tournaments"],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<Tournament>>(
        "/api/tournaments?limit=50"
      );
      return res.data;
    },
  });

  const { data: liveMatchesData } = useQuery({
    queryKey: ["dashboard-live-matches"],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Match[]>>("/api/matches/live");
      return res.data.data;
    },
  });

  const tournaments = tournamentsData?.data ?? [];
  const totalTournaments = tournamentsData?.pagination?.total ?? tournaments.length;
  const totalTeams = tournaments.reduce(
    (sum, t) => sum + (t._count?.teams ?? 0),
    0
  );
  const completedTournaments = tournaments.filter(
    (t) => t.status === "COMPLETED"
  ).length;
  const liveMatchCount = liveMatchesData?.length ?? 0;

  const greeting = session?.user?.name
    ? `Welcome back, ${session.user.name.split(" ")[0]}`
    : "Welcome to CricFlow";

  return (
    <AppShell>
      {/* Hero */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">{greeting}</h1>
        <p className="mt-1 text-muted-foreground">
          Manage tournaments, track live scores, and view cricket statistics.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Trophy}
          label="Tournaments"
          value={tournamentsData ? String(totalTournaments) : "—"}
          href="/tournaments"
          color="bg-emerald-500/10 text-emerald-600"
        />
        <StatCard
          icon={Radio}
          label="Live Matches"
          value={liveMatchesData ? String(liveMatchCount) : "—"}
          href="/matches"
          color="bg-red-500/10 text-red-600"
        />
        <StatCard
          icon={Users}
          label="Teams"
          value={tournamentsData ? String(totalTeams) : "—"}
          href="/tournaments"
          color="bg-blue-500/10 text-blue-600"
        />
        <StatCard
          icon={TrendingUp}
          label="Completed"
          value={tournamentsData ? String(completedTournaments) : "—"}
          href="/tournaments"
          color="bg-amber-500/10 text-amber-600"
        />
      </div>

      {/* Quick Actions */}
      {session?.user && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/tournaments"
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-all hover:shadow-md hover:border-emerald-500/30"
            >
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <Trophy className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="font-medium">Browse Tournaments</p>
                <p className="text-sm text-muted-foreground">
                  View and manage tournaments
                </p>
              </div>
            </Link>
            <Link
              href="/matches"
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-all hover:shadow-md hover:border-emerald-500/30"
            >
              <div className="rounded-lg bg-red-500/10 p-2">
                <Radio className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="font-medium">Live Matches</p>
                <p className="text-sm text-muted-foreground">
                  Watch live scoring updates
                </p>
              </div>
            </Link>
            <Link
              href={
                (session.user as { role?: string })?.role === "ADMIN"
                  ? "/schedule"
                  : "/tournaments"
              }
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-all hover:shadow-md hover:border-emerald-500/30"
            >
              <div className="rounded-lg bg-blue-500/10 p-2">
                <CalendarDays className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="font-medium">Schedule</p>
                <p className="text-sm text-muted-foreground">
                  View upcoming fixtures
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Not logged in CTA */}
      {!session?.user && (
        <div className="mt-8 rounded-xl border bg-gradient-to-br from-emerald-500/5 to-emerald-500/10 p-8 text-center">
          <Trophy className="mx-auto h-12 w-12 text-emerald-500 mb-4" />
          <h2 className="text-xl font-bold mb-2">
            Get started with CricFlow
          </h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Sign in to create tournaments, manage teams, and score matches in
            real-time.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </AppShell>
  );
}
