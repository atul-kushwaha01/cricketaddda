"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BarChart3, Loader2 } from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/lib/api";
import type { ApiResponse } from "@/types";

interface ManhattanData {
  labels: number[];
  datasets: { inningNumber: number; teamName: string; data: number[] }[];
}

interface WormData {
  labels: string[];
  datasets: { inningNumber: number; teamName: string; data: number[] }[];
}

interface PhaseWiseData {
  innings: {
    inningNumber: number;
    teamName: string;
    phases: {
      phase: string;
      overs: string;
      runs: number;
      wickets: number;
      runRate: number;
    }[];
  }[];
}

export default function MatchAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const { data: manhattan, isLoading } = useQuery({
    queryKey: ["match-manhattan", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<ManhattanData>>(
        `/api/matches/${id}/analytics/manhattan`
      );
      return res.data.data;
    },
  });

  const { data: worm } = useQuery({
    queryKey: ["match-worm", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<WormData>>(
        `/api/matches/${id}/analytics/worm`
      );
      return res.data.data;
    },
  });

  const { data: phases } = useQuery({
    queryKey: ["match-phases", id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PhaseWiseData>>(
        `/api/matches/${id}/analytics/phase-wise`
      );
      return res.data.data;
    },
  });

  const manhattanRows = (manhattan?.labels ?? []).map((over, idx) => {
    const row: Record<string, string | number> = { over: `Ov ${over + 1}` };
    for (const ds of manhattan?.datasets ?? []) {
      row[ds.teamName] = ds.data[idx] ?? 0;
    }
    return row;
  });

  const wormRows = (worm?.labels ?? []).map((label, idx) => {
    const row: Record<string, string | number> = { ball: label };
    for (const ds of worm?.datasets ?? []) {
      row[ds.teamName] = ds.data[idx] ?? 0;
    }
    return row;
  });

  const colors = ["#10b981", "#3b82f6"];

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href={`/matches/${id}/live`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Match
        </Link>

        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-emerald-500" />
          Match Analytics
        </h1>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Manhattan (Runs / Over)</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                {manhattanRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No ball data yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={manhattanRows}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="over" tick={{ fontSize: 12 }} />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {(manhattan?.datasets ?? []).map((ds, i) => (
                        <Bar
                          key={ds.inningNumber}
                          dataKey={ds.teamName}
                          fill={colors[i % colors.length]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Worm Chart (Cumulative Runs)</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                {wormRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No ball data yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={wormRows}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="ball" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      {(worm?.datasets ?? []).map((ds, i) => (
                        <Line
                          key={ds.inningNumber}
                          type="monotone"
                          dataKey={ds.teamName}
                          stroke={colors[i % colors.length]}
                          dot={false}
                          strokeWidth={2}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {(phases?.innings ?? []).map((inn) => (
              <Card key={inn.inningNumber}>
                <CardHeader>
                  <CardTitle className="text-base">
                    Phase Breakdown — {inn.teamName}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {inn.phases.map((p) => (
                    <div
                      key={p.phase}
                      className="flex items-center justify-between rounded-lg border px-3 py-2"
                    >
                      <div>
                        <p className="font-medium">{p.phase}</p>
                        <p className="text-xs text-muted-foreground">
                          Overs {p.overs}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">
                          {p.runs}/{p.wickets}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          RR: {p.runRate}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
