// Server-side logging in one place. Never pass passwords, tokens or request bodies.

type Context = Record<string, unknown>;

function write(level: "info" | "warn" | "error", message: string, extra: unknown[]) {
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${message}`;

  console[level](line, ...extra.filter((value) => value !== undefined));
}

export const logger = {
  info: (message: string, context?: Context) => write("info", message, [context]),
  warn: (message: string, context?: Context) => write("warn", message, [context]),
  error: (message: string, error?: unknown, context?: Context) =>
    write("error", message, [error, context]),
};
