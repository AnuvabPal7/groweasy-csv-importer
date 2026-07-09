"use client";

import {
  LayoutDashboard,
  Users,
  MessageSquare,
  UserCog,
  Link2,
  Megaphone,
  Phone,
  Settings2,
  Code2,
  Target,
  Moon,
  Sun,
} from "lucide-react";

interface SidebarProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const mainNav = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Megaphone, label: "Generate Leads" },
  { icon: Users, label: "Manage Leads", active: true },
  { icon: MessageSquare, label: "Engage Leads" },
];

const controlNav = [
  { icon: UserCog, label: "Team Members" },
  { icon: Link2, label: "Lead Sources" },
  { icon: Megaphone, label: "Ad Accounts" },
  { icon: MessageSquare, label: "WhatsApp Account" },
  { icon: Phone, label: "Tele Calling" },
  { icon: Settings2, label: "CRM Fields" },
  { icon: Code2, label: "API Center" },
];

export function Sidebar({ darkMode, onToggleDarkMode }: SidebarProps) {
  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)]">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-sm font-bold text-white">
          G
        </div>
        <span className="text-lg font-semibold tracking-tight">GrowEasy</span>
      </div>

      <div className="mx-4 mb-4 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-600 dark:bg-orange-900/40 dark:text-orange-300">
            TC
          </div>
          <div>
            <p className="text-sm font-medium">Test Corp</p>
            <p className="text-xs text-[var(--muted)]">OWNER</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3">
        <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
          Main
        </p>
        <ul className="space-y-0.5">
          {mainNav.map(({ icon: Icon, label, active }) => (
            <li key={label}>
              <button
                type="button"
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-teal-50 font-medium text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                    : "text-[var(--foreground)] hover:bg-[var(--background)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            </li>
          ))}
        </ul>

        <p className="mb-2 mt-6 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
          Control Center
        </p>
        <ul className="space-y-0.5">
          {controlNav.map(({ icon: Icon, label }) => (
            <li key={label}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--background)]"
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-[var(--sidebar-border)] p-4">
        <button
          type="button"
          className="mb-3 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--foreground)] hover:bg-[var(--background)]"
        >
          <Target className="h-4 w-4" />
          Business Center
        </button>
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--background)]"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {darkMode ? "Light mode" : "Dark mode"}
        </button>
      </div>
    </aside>
  );
}
