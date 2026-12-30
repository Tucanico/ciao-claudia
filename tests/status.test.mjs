import assert from "node:assert/strict";
import { test } from "node:test";
import { handleStatus } from "../src/lib/status.ts";

const TOKEN = "test-token";
const env = {
  STATUS_TOKEN: TOKEN,
  MONGODB_URI: "mongodb://user:db-password@fake.example",
  CLOUDINARY_API_KEY: "fake-api-key",
  CLOUDINARY_API_SECRET: "fake-api-secret",
  VERCEL_GIT_COMMIT_SHA: "0123456789abcdef",
  VERCEL_GIT_COMMIT_MESSAGE: "fix: something\n\nMore text",
};
const never = () => new Promise(() => {});

async function ask({
  env: envChanges,
  services,
  authorization = `Bearer ${TOKEN}`,
} = {}) {
  const calls = [];
  const logs = [];
  const fakes = {
    pingDatabase: async () => ({ ok: 1 }),
    countStories: async () => 40,
    countPhotos: async () => 34,
    cloudinaryUsage: async () => ({ credits: { usage: 5, limit: 25 } }),
    ...services,
  };
  const response = await handleStatus(
    new Request("http://localhost/api/status", {
      headers: authorization ? { authorization } : {},
    }),
    {
      env: { ...env, ...envChanges },
      services: Object.fromEntries(
        Object.entries(fakes).map(([name, run]) => [
          name,
          () => (calls.push(name), run()),
        ])
      ),
      timeoutMs: 200,
      log: (message) => logs.push(message),
    }
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  const body = JSON.parse(text);
  const items = Object.fromEntries(
    (body.sections ?? []).flatMap((s) => s.items).map((i) => [i.id, i])
  );
  return { status: response.status, body, items, text, calls, logs: logs.join() };
}

test("no token set: 503, and nothing is checked", async () => {
  for (const STATUS_TOKEN of [undefined, "", "  "]) {
    const result = await ask({ env: { STATUS_TOKEN }, authorization: "Bearer " });
    assert.equal(result.status, 503);
    assert.deepEqual(result.body, { error: "not_configured" });
    assert.deepEqual(result.calls, []);
  }
});

test("wrong or missing token: 401, and nothing is checked", async () => {
  for (const authorization of [null, "Bearer wrong", "Bearer ", TOKEN, `Basic ${TOKEN}`]) {
    const result = await ask({ authorization });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: "unauthorized" });
    assert.deepEqual(result.calls, []);
  }
});

test("everything fine: the whole answer", async () => {
  const { status, body, logs } = await ask();
  assert.equal(status, 200);
  assert.equal(new Date(body.generatedAt).toISOString(), body.generatedAt);
  delete body.generatedAt;
  assert.deepEqual(body, {
    schema: 1,
    app: "ciao-claudia",
    deploy: { version: "0123456", detail: "fix: something" },
    usage: [
      { id: "cloudinary-credits", label: "Cloudinary credits", used: 5, limit: 25, unit: "credits", level: "ok" },
    ],
    sections: [
      {
        title: "Health",
        items: [
          { id: "database", label: "Database", value: "Running", level: "ok" },
          { id: "cloudinary", label: "Cloudinary", value: "Running", level: "ok" },
        ],
      },
      {
        title: "Content",
        items: [
          { id: "stories", label: "Stories", value: 40 },
          { id: "photos", label: "Photos in the gallery", value: 34 },
        ],
      },
    ],
    deadlines: [],
  });
  assert.equal(logs, "");
});

test("outside Vercel the version is null and there is no detail", async () => {
  const { body } = await ask({
    env: { VERCEL_GIT_COMMIT_SHA: undefined, VERCEL_GIT_COMMIT_MESSAGE: undefined },
  });
  assert.deepEqual(body.deploy, { version: null });
});

test("credits: warning from 80%, error from 95%, left out without a limit", async () => {
  const credits = async (usage, limit) =>
    (await ask({ services: { cloudinaryUsage: async () => ({ credits: { usage, limit } }) } })).body.usage;
  assert.equal((await credits(19.9, 25))[0].level, "ok");
  assert.equal((await credits(20, 25))[0].level, "warning");
  assert.equal((await credits(23.75, 25))[0].level, "error");
  assert.deepEqual(await credits(5, undefined), []);
});

test("Cloudinary down: the rest is reported, and no secret gets out", async () => {
  const { status, body, items, text, logs } = await ask({
    services: {
      cloudinaryUsage: () =>
        Promise.reject({
          error: { message: "Invalid api_key fake-api-key", http_code: 401 },
          request_options: { auth: "fake-api-key:fake-api-secret" },
        }),
    },
  });
  assert.equal(status, 200);
  assert.equal(items.cloudinary.level, "error");
  assert.equal(items.cloudinary.detail, "http_401");
  assert.equal(items["cloudinary-credits"].level, "unknown");
  assert.deepEqual(body.usage, []);
  assert.equal(items.database.level, "ok");
  assert.equal(items.stories.value, 40);
  assert.doesNotMatch(text, /Invalid|fake-api/);
  assert.match(logs, /Invalid api_key \*\*\*/);
  assert.doesNotMatch(logs, /fake-api/);
});

test("database down: the counts are unknown, Cloudinary is still reported", async () => {
  const down = async () => {
    throw Object.assign(new Error(`cannot reach ${env.MONGODB_URI}`), {
      name: "MongoServerSelectionError",
    });
  };
  const { status, body, items, text, logs } = await ask({
    services: { pingDatabase: down, countStories: down, countPhotos: down },
  });
  assert.equal(status, 200);
  assert.equal(items.database.level, "error");
  assert.equal(items.database.detail, "unreachable");
  assert.equal(items.stories.level, "unknown");
  assert.equal(items.photos.level, "unknown");
  assert.equal(items.cloudinary.level, "ok");
  assert.equal(body.usage.length, 1);
  assert.doesNotMatch(text + logs, /db-password/);
});

test("services too slow: each is cut off, all at the same time", async () => {
  const start = performance.now();
  const { status, items } = await ask({
    services: { pingDatabase: never, cloudinaryUsage: never },
  });
  assert.ok(performance.now() - start < 380, "the checks ran one after the other");
  assert.equal(status, 200);
  assert.equal(items.database.detail, "timeout");
  assert.equal(items.cloudinary.detail, "timeout");
  assert.equal(items.stories.value, 40);
});
