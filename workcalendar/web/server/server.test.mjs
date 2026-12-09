import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { createApp } from "./index.mjs";
test("accounts isolate state, sessions expire on logout, CAS rejects stale writers and CSRF", async () => {
  const dir = mkdtempSync(join(tmpdir(), "calendar-test-"));
  let fake;
  if (!process.env.TEST_ENGINE_URL) {
    fake = createServer((req, res) => {
      res.setHeader("content-type", "application/json");
      res.end("{}");
    });
    await new Promise((r) => fake.listen(0, "127.0.0.1", r));
  }
  const app = await createApp({
    dataDir: dir,
    engineUrl:
      process.env.TEST_ENGINE_URL || "http://127.0.0.1:" + fake.address().port,
    origin: "http://localhost",
    scheduler: false,
  });
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + app.server.address().port;
  async function call(path, body, cookie, method = "POST", origin) {
    const r = await fetch(url + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: r.status,
      value: await r.json(),
      cookie: r.headers.get("set-cookie")?.split(";")[0],
    };
  }
  try {
    assert.equal((await call("state", null, null, "GET")).status, 401);
    const a = await call("register", {
        name: "test-one",
        password: "long-secure-password",
      }),
      b = await call("register", {
        name: "test-two",
        password: "another-long-password",
      });
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    assert.equal(
      (await call("login", { name: "test-one", password: "wrong-password" }))
        .status,
      401,
    );
    const data = {
      format: "workcalendar-backup",
      version: 1,
      settings: {},
      shifts: [],
      rates: [],
      notes: [{ date: "2026-12-09", text: "private" }],
      payments: [],
      payoutRules: [],
      accruals: [],
      absences: [],
      templates: [],
      assignments: [],
      holidays: [],
    };
    let saved = await call("state", { revision: 0, data }, a.cookie, "PUT");
    assert.equal(saved.status, 200);
    assert.equal(saved.value.revision, 1);
    assert.equal((await call("state", null, b.cookie, "GET")).value.data, null);
    assert.equal(
      (await call("state", null, a.cookie, "GET")).value.data.notes[0].text,
      "private",
    );
    assert.equal(
      (await call("state", { revision: 0, data }, a.cookie, "PUT")).status,
      409,
    );
    assert.equal(
      (
        await call(
          "state",
          { revision: 1, data },
          a.cookie,
          "PUT",
          "https://evil.example",
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          "subscriptions",
          {
            endpoint: "http://127.0.0.1/secret",
            keys: { auth: "x", p256dh: "x" },
          },
          a.cookie,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await call(
          "state",
          { revision: 1, data: { ...data, format: "bad" } },
          a.cookie,
          "PUT",
        )
      ).status,
      422,
    );
    await call("logout", {}, a.cookie);
    assert.equal((await call("logout", {}, a.cookie)).status, 200);
    assert.equal((await call("state", null, a.cookie, "GET")).status, 401);
  } finally {
    await app.close();
    if (fake) await new Promise((r) => fake.close(r));
    rmSync(dir, { recursive: true });
  }
});
