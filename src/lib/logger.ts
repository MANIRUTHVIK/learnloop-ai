type LogLevel = "INFO" | "WARN" | "ERROR";

const ANSI = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
} as const;

const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "cookie",
  "auth_secret",
  "database_url",
]);

function shouldUseAnsiColors(): boolean {
  return !process.env.VERCEL && process.env.NO_COLOR !== "1";
}

function sanitizeMeta(
  meta?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
    } else if (value instanceof Error) {
      clean[key] = { name: value.name, message: value.message };
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function formatError(error: unknown): string {
  if (!error) return "";
  if (error instanceof Error) {
    const base = `${error.name}: ${error.message}`;
    if (process.env.NODE_ENV !== "production" && error.stack) {
      const topLines = error.stack.split("\n").slice(1, 4).join(" | ").trim();
      return `${base} (${topLines})`;
    }
    return base;
  }
  return String(error);
}

function emit(
  level: LogLevel,
  route: string,
  message: string,
  meta?: Record<string, unknown>,
  error?: unknown
) {
  const timestamp = new Date().toISOString();
  const safeMeta = sanitizeMeta(meta);
  const metaStr =
    safeMeta && Object.keys(safeMeta).length > 0
      ? ` ${JSON.stringify(safeMeta)}`
      : "";
  const errStr = error ? ` | err="${formatError(error)}"` : "";

  if (shouldUseAnsiColors()) {
    const levelColor =
      level === "ERROR"
        ? ANSI.red
        : level === "WARN"
          ? ANSI.yellow
          : ANSI.cyan;
    const line = `${ANSI.dim}${timestamp}${ANSI.reset} ${levelColor}[${level}]${ANSI.reset} ${ANSI.magenta}[${route}]${ANSI.reset} ${message}${ANSI.dim}${metaStr}${ANSI.reset}${errStr ? ` ${ANSI.red}${errStr}${ANSI.reset}` : ""}`;

    if (level === "ERROR") {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  } else {
    // Vercel Runtime Logs: clean single-line structured output without ANSI codes
    const line = `${timestamp} [${level}] [${route}] ${message}${metaStr}${errStr}`;
    if (level === "ERROR") {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }
}

export const logger = {
  info(route: string, message: string, meta?: Record<string, unknown>) {
    emit("INFO", route, message, meta);
  },
  warn(route: string, message: string, meta?: Record<string, unknown>) {
    emit("WARN", route, message, meta);
  },
  error(
    route: string,
    message: string,
    error?: unknown,
    meta?: Record<string, unknown>
  ) {
    emit("ERROR", route, message, meta, error);
  },
};

export function createRouteLogger(route: string) {
  const startedAt = Date.now();
  return {
    info(message: string, meta?: Record<string, unknown>) {
      logger.info(route, message, {
        ...meta,
        durationMs: Date.now() - startedAt,
      });
    },
    warn(message: string, meta?: Record<string, unknown>) {
      logger.warn(route, message, {
        ...meta,
        durationMs: Date.now() - startedAt,
      });
    },
    error(message: string, error?: unknown, meta?: Record<string, unknown>) {
      logger.error(route, message, error, {
        ...meta,
        durationMs: Date.now() - startedAt,
      });
    },
  };
}
