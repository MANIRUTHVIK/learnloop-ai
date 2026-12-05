"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BookOpen, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";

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
    <div className="grid min-h-screen grid-cols-1 bg-[#faf8ff] text-[#131b2e] antialiased lg:grid-cols-2">
      {/* Left Side: Brand & Animated Doodle */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-8 text-white sm:p-12 lg:p-16">
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-violet-400/20 blur-3xl" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-white shadow-xs backdrop-blur-xs">
            <BookOpen className="h-6 w-6" />
          </div>
          <span className="text-2xl font-semibold tracking-tight text-white">
            LearnLoop AI
          </span>
        </div>

        {/* Animated Educational Doodle */}
        <div className="relative z-10 my-8 flex items-center justify-center lg:my-0">
          <div className="mx-auto w-full max-w-md">
            <svg
              className="h-auto w-full"
              viewBox="0 0 400 320"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="200" cy="160" fill="#ffffff" fillOpacity="0.12" r="115" />
              <circle cx="130" cy="110" fill="#ffffff" fillOpacity="0.08" r="55" />

              <circle
                className="doodle-spin-1"
                cx="315"
                cy="75"
                fill="none"
                r="24"
                stroke="#c7d2fe"
                strokeDasharray="5 5"
                strokeWidth="2"
              />

              {/* Open Book (Center) */}
              <g className="doodle-float-1">
                <path
                  d="M120 190 C120 180, 160 175, 200 188 C240 175, 280 180, 280 190 L280 245 C280 235, 240 230, 200 242 C160 230, 120 235, 120 245 Z"
                  fill="#ffffff"
                  fillOpacity="0.95"
                />
                <path
                  d="M200 188 L200 242"
                  stroke="#4f46e5"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <path
                  d="M138 202 C156 198, 175 200, 188 205"
                  fill="none"
                  stroke="#818cf8"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <path
                  d="M138 214 C156 210, 175 212, 188 217"
                  fill="none"
                  stroke="#c7d2fe"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <path
                  d="M262 202 C244 198, 225 200, 212 205"
                  fill="none"
                  stroke="#818cf8"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <path
                  d="M262 214 C244 210, 225 212, 212 217"
                  fill="none"
                  stroke="#c7d2fe"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
              </g>

              {/* Graduation Cap (Top Left) */}
              <g className="doodle-float-2">
                <polygon
                  fill="#ffffff"
                  fillOpacity="0.95"
                  points="105,105 145,88 185,105 145,122"
                />
                <path
                  d="M122 114 L122 132 C122 138, 168 138, 168 132 L168 114"
                  fill="#e0e7ff"
                />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="185"
                  x2="185"
                  y1="105"
                  y2="128"
                />
                <circle cx="185" cy="131" fill="#fde047" r="3.5" />
              </g>

              {/* Lightbulb / Idea (Top Right) */}
              <g className="doodle-float-1">
                <circle cx="265" cy="115" fill="#fef08a" fillOpacity="0.95" r="18" />
                <rect fill="#e0e7ff" height="8" rx="3" width="14" x="258" y="133" />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="265"
                  x2="265"
                  y1="86"
                  y2="92"
                />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="292"
                  x2="286"
                  y1="115"
                  y2="115"
                />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="244"
                  x2="238"
                  y1="115"
                  y2="115"
                />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="284"
                  x2="280"
                  y1="96"
                  y2="100"
                />
                <line
                  stroke="#fde047"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                  x1="246"
                  x2="250"
                  y1="96"
                  y2="100"
                />
              </g>

              {/* Sparkles & Stars */}
              <g className="doodle-pulse-1">
                <path
                  d="M90 175 L93 182 L100 185 L93 188 L90 195 L87 188 L80 185 L87 182 Z"
                  fill="#fde047"
                />
                <path
                  d="M315 195 L317 200 L322 202 L317 204 L315 209 L313 204 L308 202 L313 200 Z"
                  fill="#ffffff"
                />
                <circle cx="215" cy="75" fill="#a5b4fc" r="4" />
                <circle cx="110" cy="245" fill="#fde047" r="3.5" />
              </g>
            </svg>
          </div>
        </div>

        {/* Educational Headline / Tagline */}
        <div className="relative z-10 max-w-lg">
          <h1 className="mb-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Study smarter, retain more.
          </h1>
          <p className="text-base text-indigo-100/90">
            Master your subjects faster with AI-powered study plans, smart
            flashcards, and diagnostic quizzes.
          </p>
        </div>
      </section>

      {/* Right Side: Credential Form */}
      <main className="flex items-center justify-center bg-[#faf8ff] p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[440px] rounded-xl border border-[#c7c4d8]/50 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <h2 className="mb-2 text-2xl font-semibold tracking-tight text-[#131b2e]">
              Sign in to your workspace
            </h2>
            <p className="text-sm text-[#464555]">
              Enter your credentials to access your study materials, quizzes,
              and study plans.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="email"
                className="text-sm font-semibold text-[#131b2e]"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#c7c4d8] bg-white px-3.5 py-2.5 text-sm text-[#131b2e] placeholder:text-[#777587] transition-colors focus:border-[#3525cd] focus:ring-2 focus:ring-[#3525cd]/20 focus:outline-none"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-[#ba1a1a]">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="password"
                className="text-sm font-semibold text-[#131b2e]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-[#c7c4d8] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#131b2e] placeholder:text-[#777587] transition-colors focus:border-[#3525cd] focus:ring-2 focus:ring-[#3525cd]/20 focus:outline-none"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-[#464555] transition-colors hover:text-[#131b2e]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-[#ba1a1a]">
                  {errors.password.message}
                </p>
              )}
            </div>

            {serverError && (
              <div className="rounded-lg bg-[#ffdad6] px-3.5 py-2.5 text-xs font-medium text-[#93000a]">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#3525cd] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4f46e5] focus:ring-2 focus:ring-[#3525cd]/30 focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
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
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
