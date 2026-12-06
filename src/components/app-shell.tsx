"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <div className="flex shrink-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Link href="/dashboard" className="flex shrink-0 items-center">
              <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
                LearnLoop{" "}
                <span className="text-primary">AI</span>
              </span>
            </Link>
          </div>

          <nav
            aria-label="Primary Navigation"
            className="hidden h-full items-center gap-4 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex h-full items-center px-2.5 text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-b-[3px] border-primary text-primary"
                      : "rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-accent text-xs font-extrabold text-accent-foreground">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-bold text-foreground">
                {user.name}
              </span>
            </div>

            <div className="hidden h-5 w-px bg-border sm:block" />
            <SignOutButton />
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between border-r border-border bg-card">
            <div>
              <div className="flex h-16 items-center justify-between border-b border-border px-5">
                <span className="font-heading text-lg font-extrabold text-foreground">
                  LearnLoop <span className="text-primary">AI</span>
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
                        "flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-bold transition-colors",
                        active
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-border p-4">
              <p className="text-sm font-bold text-foreground">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          </aside>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl flex-1">
        <main className="w-full px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
