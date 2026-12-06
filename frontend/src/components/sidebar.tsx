"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  Trophy,
  Radio,
  Users,
  CalendarDays,
  Settings,
  UserCircle,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";

const commonLinks = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/matches", label: "Live Matches", icon: Radio },
];

const adminLinks = [
  { href: "/teams", label: "Teams", icon: Users },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/admin/lookup-player", label: "Find Player", icon: Search },
  { href: "/settings", label: "Settings", icon: Settings },
];

const playerLinks = [
  { href: "/players/profile", label: "My Profile", icon: UserCircle },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userRole = (session?.user as { role?: string })?.role;

  const roleLinks = userRole === "ADMIN" ? adminLinks : userRole === "PLAYER" ? playerLinks : [];

  return (
    <aside className="hidden lg:flex w-64 flex-col border-r bg-card min-h-[calc(100vh-4rem)]">
      <nav className="flex flex-col gap-1 p-4">
        {commonLinks.map((link) => {
          const isActive =
            pathname === link.href || pathname.startsWith(`${link.href}/`);

          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <link.icon className={cn("h-4 w-4", isActive && "text-emerald-500")} />
              {link.label}
            </Link>
          );
        })}

        {/* Role-specific links (only when logged in) */}
        {roleLinks.length > 0 && (
          <>
            <div className="my-2 h-px bg-border" />
            {roleLinks.map((link) => {
              const isActive =
                pathname === link.href || pathname.startsWith(`${link.href}/`);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <link.icon className={cn("h-4 w-4", isActive && "text-emerald-500")} />
                  {link.label}
                </Link>
              );
            })}
          </>
        )}
      </nav>
    </aside>
  );
}
