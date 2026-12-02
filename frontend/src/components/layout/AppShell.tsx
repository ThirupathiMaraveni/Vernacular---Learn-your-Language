import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  FlaskConical,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  School,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/workspace", label: "Translate", icon: Languages },
  { to: "/classroom", label: "Classroom Mode", icon: School },
  { to: "/speech", label: "Speech Studio", icon: Mic },
  { to: "/library", label: "Lesson Library", icon: BookOpen },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/evaluation", label: "Evaluation (BLEU)", icon: FlaskConical },
];

export const AppShell: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-stone-900 dark:bg-[#121413] dark:text-stone-100 flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5DFD3] bg-[#FFFDF9] dark:border-stone-800 dark:bg-[#191C1A]">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-[#E5DFD3] dark:border-stone-800">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F6E58] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="font-serif text-base font-bold leading-none text-stone-900 dark:text-stone-100">Vernacular</p>
              <p className="text-[11px] font-medium text-stone-500">Classroom Assistant</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#E9F3EF] text-[#185846] dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "text-stone-600 hover:bg-[#F3EFE6] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          {user && (
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">{user.full_name}</p>
                <Badge variant={user.role === "admin" ? "violet" : "teal"}>{user.role}</Badge>
              </div>
              <p className="truncate text-xs text-slate-500 mt-0.5">{user.school_name}</p>
            </div>
          )}
          <ThemeToggle className="w-full" />
          <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E5DFD3] bg-[#FFFDF9] dark:border-stone-800 dark:bg-[#191C1A] px-4 py-3 lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1F6E58] text-white">
            <GraduationCap className="h-4 w-4" />
          </div>
          <span className="font-serif font-bold text-stone-900 dark:text-stone-100">Vernacular</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Button
            variant="outline"
            size="icon"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {mobileOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 space-y-1 lg:hidden">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-100"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
          <Button variant="outline" size="sm" className="w-full mt-2" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          <div className="border-b border-slate-200/80 pb-4">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm sm:text-base text-slate-600">{subtitle}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
};
