import { createHash, timingSafeEqual } from "node:crypto";
import { inspect } from "node:util";

// The answer follows, field by field:
// https://github.com/Tucanico/tucanico-dev/blob/main/docs/status-format.md

const CHECK_TIMEOUT_MS = 4000;

type Level = "ok" | "warning" | "error" | "unknown";

interface Item {
  id: string;
  label: string;
  value: string | number;
  level?: Level;
  detail?: string;
}

interface Usage {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  level: Level;
}

export interface StatusServices {
  pingDatabase: () => Promise<unknown>;
  countStories: () => Promise<number>;
  countPhotos: () => Promise<number>;
  cloudinaryUsage: () => Promise<{
    credits?: { usage?: number; limit?: number };
  }>;
}

export interface StatusOptions {
  env: Record<string, string | undefined>;
  services: StatusServices;
  timeoutMs?: number;
  log?: (message: string) => void;
}

type Result<T> = { ok: true; value: T } | { ok: false; code: string };

// An error whose code is safe to show in the answer.
export class StatusError extends Error {
  readonly statusCode: string;

  constructor(statusCode: string) {
    super(statusCode);
    this.statusCode = statusCode;
  }
}

function answer(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isAuthorized(request: Request, token: string) {
  const sent = request.headers.get("authorization")?.match(/^Bearer (.+)$/i);
  // Hashing first gives both sides the same length, which timingSafeEqual needs.
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(sent?.[1] ?? ""), digest(token));
}

function errorCode(error: unknown): string {
  if (error instanceof StatusError) return error.statusCode;

  // Cloudinary rejects with a plain object, sometimes nested under `error`.
  const outer = (error ?? {}) as Record<string, unknown>;
  const { name, code, http_code } = (
    typeof outer.error === "object" && outer.error ? outer.error : outer
  ) as Record<string, unknown>;

  if (http_code === 499) return "timeout"; // the Cloudinary SDK's own timeout
  if (typeof http_code === "number") return `http_${http_code}`;
  if (code === 18 || code === 8000) return "auth_failed"; // MongoDB, Atlas
  if (name === "MongoServerSelectionError") return "unreachable";
  if (typeof code === "string" && /^E[A-Z_]+$/.test(code)) return "unreachable";
  return "failed";
}

// Cloudinary's errors carry the request, API key and secret included.
function withoutSecrets(text: string, env: StatusOptions["env"]) {
  const uri = env.MONGODB_URI ?? "";
  const secrets = [
    uri,
    uri.match(/:\/\/[^:]+:([^@]+)@/)?.[1],
    env.CLOUDINARY_API_KEY,
    env.CLOUDINARY_API_SECRET,
    env.STATUS_TOKEN,
  ];
  return secrets.reduce<string>(
    (result, secret) => (secret ? result.replaceAll(secret, "***") : result),
    text
  );
}

function level(used: number, limit: number): Level {
  if (used >= limit * 0.95) return "error";
  return used >= limit * 0.8 ? "warning" : "ok";
}

function healthItem(id: string, label: string, result: Result<unknown>): Item {
  return result.ok
    ? { id, label, value: "Running", level: "ok" }
    : { id, label, value: "Failing", level: "error", detail: result.code };
}

function countItem(id: string, label: string, result: Result<number>): Item {
  return result.ok
    ? { id, label, value: result.value }
    : { id, label, value: "Not read", level: "unknown", detail: result.code };
}

export async function handleStatus(
  request: Request,
  {
    env,
    services,
    timeoutMs = CHECK_TIMEOUT_MS,
    log = console.error,
  }: StatusOptions
): Promise<Response> {
  const token = env.STATUS_TOKEN?.trim();
  if (!token) return answer({ error: "not_configured" }, 503);
  if (!isAuthorized(request, token)) {
    return answer({ error: "unauthorized" }, 401);
  }

  async function check<T>(
    name: string,
    run: () => Promise<T>
  ): Promise<Result<T>> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new StatusError("timeout")), timeoutMs);
      });
      return { ok: true, value: await Promise.race([run(), timeout]) };
    } catch (error) {
      const details = withoutSecrets(inspect(error, { depth: 4 }), env);
      log(`Status check failed (${name}): ${details}`);
      return { ok: false, code: errorCode(error) };
    } finally {
      clearTimeout(timer);
    }
  }

  const [database, stories, photos, cloudinary] = await Promise.all([
    check("database", services.pingDatabase),
    check("stories", services.countStories),
    check("photos", services.countPhotos),
    check("cloudinary", services.cloudinaryUsage),
  ]);

  const health = [
    healthItem("database", "Database", database),
    healthItem("cloudinary", "Cloudinary", cloudinary),
  ];
  const usage: Usage[] = [];
  const creditsId = "cloudinary-credits";
  const creditsLabel = "Cloudinary credits";

  if (cloudinary.ok) {
    const { usage: used, limit } = cloudinary.value.credits ?? {};
    // Plans without a credit limit have nothing to measure against.
    if (typeof used === "number" && typeof limit === "number" && limit > 0) {
      usage.push({
        id: creditsId,
        label: creditsLabel,
        used,
        limit,
        unit: "credits",
        level: level(used, limit),
      });
    }
  } else {
    // A usage bar needs a limit, which is unknown here, so it is an item instead.
    health.push({
      id: creditsId,
      label: creditsLabel,
      value: "Not read",
      level: "unknown",
    });
  }

  const detail = env.VERCEL_GIT_COMMIT_MESSAGE?.split("\n")[0].trim();

  return answer({
    schema: 1,
    app: "ciao-claudia",
    generatedAt: new Date().toISOString(),
    deploy: {
      version: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
      ...(detail && { detail }),
    },
    usage,
    sections: [
      { title: "Health", items: health },
      {
        title: "Content",
        items: [
          countItem("stories", "Stories", stories),
          countItem("photos", "Photos in the gallery", photos),
        ],
      },
    ],
    deadlines: [],
  });
}
