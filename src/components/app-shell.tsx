"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  user: {
    name: string;
    email: string;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/documents", label: "Documents" },
  { href: "/flashcards", label: "Flashcards" },
  { href: "/revision", label: "Revision" },
  { href: "/assessments", label: "Assessments" },
  { href: "/planner", label: "Study Plan" },
  { href: "/tutor", label: "AI Tutor" },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#131b2e] flex flex-col">
      {/* Stitch Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-50 w-full border-b border-[#c7c4d8]/60 bg-white shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          {/* Left: Brand Logo + Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4f46e5] text-white shadow-xs">
                <BookOpen className="h-5 w-5" />
              </div>
              <span className="text-lg font-semibold tracking-tight text-[#131b2e]">
                LearnLoop AI
              </span>
            </Link>
          </div>

          {/* Center: 7 Horizontal Navigation Tabs (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden h-full items-center gap-5 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex h-full items-center px-2 text-sm font-semibold transition-colors duration-150",
                    active
                      ? "border-b-2 border-[#3525cd] text-[#3525cd]"
                      : "rounded-lg text-[#464555] hover:bg-[#f2f3ff] hover:text-[#131b2e]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: User Profile & Sign out */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c7c4d8] bg-[#eaedff] text-xs font-bold text-[#3525cd]">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-semibold text-[#131b2e]">
                {user.name}
              </span>
            </div>

            <div className="hidden h-4 w-px bg-[#c7c4d8] sm:block" />
            <SignOutButton />
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#131b2e]/30 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-white shadow-xl">
            <div>
              <div className="flex h-16 items-center justify-between border-b border-[#e2e8f0] px-5">
                <span className="text-base font-bold text-[#131b2e]">
                  LearnLoop AI
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav className="space-y-1 p-3">
                {NAV_ITEMS.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "block rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors",
                        active
                          ? "bg-[#eaedff] text-[#3525cd]"
                          : "text-[#464555] hover:bg-[#f2f3ff] hover:text-[#131b2e]"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-[#e2e8f0] p-4">
              <p className="text-sm font-semibold text-[#131b2e]">
                {user.name}
              </p>
              <p className="text-xs text-[#464555]">{user.email}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <div className="flex-1 w-full mx-auto max-w-7xl">
        <main className="w-full px-4 sm:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
