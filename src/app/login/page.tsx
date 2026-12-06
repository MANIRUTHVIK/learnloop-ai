"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ShieldCheck,
  BookOpenCheck,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginFormSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = await response.json();
      if (!response.ok) {
        setServerError(data.error || "Sign in failed. Please try again.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setServerError("Network error. Please check your connection and retry.");
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-2">
      {/* Left Side: Brand Hero with Real Product Preview */}
      <section className="flex flex-col justify-between bg-gradient-to-br from-brand-from via-brand-via to-brand-to p-6 text-primary-foreground sm:p-10 lg:p-14">
        <div>
          <span className="font-heading text-2xl font-extrabold tracking-tight text-primary-foreground">
            LearnLoop <span className="text-brand-highlight">AI</span>
          </span>
        </div>

        {/* Real Product Preview Card */}
        <div className="my-8 space-y-4 lg:my-0">
          <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-5 text-foreground">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Diagnostic Preview
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success-text-soft">
                <ShieldCheck className="h-3.5 w-3.5" />
                Evidence-Backed
              </span>
            </div>

            <p className="mb-3 font-heading text-base font-extrabold text-foreground">
              Strict 2PL vs. Deadlock Prevention
            </p>

            <div className="space-y-2 text-sm">
              <div className="rounded-xl border border-destructive/25 bg-destructive-bg px-3 py-2 text-destructive-soft-foreground">
                <span className="font-bold">Your answer: </span>
                Prevents deadlocks completely
              </div>
              <div className="rounded-xl border border-success-border bg-success-bg px-3 py-2 text-success-text-soft">
                <span className="font-bold">Correct idea: </span>
                Prevents cascading aborts by holding exclusive locks until
                commit
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <BookOpenCheck className="h-3.5 w-3.5 text-primary" />
              <span>Source: Transactions &amp; Concurrency · Section 3</span>
            </div>
          </div>

          <div className="mx-auto flex max-w-md items-center justify-between rounded-2xl border border-primary-foreground/20 bg-brand-from/60 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="h-5 w-5 text-brand-highlight" />
              <span className="text-sm font-bold text-primary-foreground">
                Recent Mastery Gain
              </span>
            </div>
            <span className="font-heading text-xl font-extrabold tabular-nums text-brand-highlight">
              58% → 88%
            </span>
          </div>
        </div>

        <div className="max-w-lg">
          <h1 className="mb-2 font-heading text-3xl font-extrabold tracking-tight text-primary-foreground sm:text-4xl">
            Understand what you missed. Prove you improved.
          </h1>
          <p className="text-base leading-relaxed text-primary-foreground/85">
            Turn your notes into flashcards, timed quizzes, evidence-based
            diagnostics, and focused study plans.
          </p>
        </div>
      </section>

      {/* Right Side: Sign-In Form */}
      <main className="flex items-center justify-center bg-background p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[440px] rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="mb-1.5 font-heading text-2xl font-extrabold tracking-tight text-foreground">
              Sign in to LearnLoop AI
            </h2>
            <p className="text-base text-muted-foreground">
              Enter your email and password to open your study workspace.
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="font-bold text-foreground">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register("email")}
              />
              {errors.email && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.email.message}</span>
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="font-bold text-foreground">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pr-12"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute inset-y-0 right-0 flex min-w-[44px] cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-r-xl"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.password.message}</span>
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive-bg px-3.5 py-2.5 text-sm font-semibold text-destructive-soft-foreground"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                <span>{serverError}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
