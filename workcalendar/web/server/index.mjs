import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  statSync,
} from "node:fs";
import { resolve, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import webpush from "web-push";
const scrypt = promisify(scryptCallback),
  root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hash = (x) => createHash("sha256").update(x).digest("hex");
const error = (status, message) =>
  Object.assign(new Error(message), { status });
export async function createApp(options = {}) {
  const dataDir =
    options.dataDir || process.env.DATA_DIR || resolve(root, ".data");
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(resolve(dataDir, "calendar.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS states(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, revision INTEGER NOT NULL, json TEXT NOT NULL, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS history(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, revision INTEGER, json TEXT, updated INTEGER, PRIMARY KEY(user_id,revision));
    CREATE TABLE IF NOT EXISTS subscriptions(endpoint TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS delivered(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, key TEXT, sent INTEGER, PRIMARY KEY(user_id,key));`);
  const origin =
    options.origin || process.env.ORIGIN || "http://localhost:3211";
  const secure = origin.startsWith("https:"),
    engineUrl =
      options.engineUrl || process.env.ENGINE_URL || "http://127.0.0.1:3212";
  const vapidFile = resolve(dataDir, "vapid.json");
  if (!existsSync(vapidFile))
    writeFileSync(vapidFile, JSON.stringify(webpush.generateVAPIDKeys()), {
      mode: 0o600,
    });
  const vapid = JSON.parse(readFileSync(vapidFile, "utf8"));
  webpush.setVapidDetails(
    process.env.VAPID_CONTACT || "mailto:cenior.pomidor@gmail.com",
    vapid.publicKey,
    vapid.privateKey,
  );
  const q = (sql, ...args) => db.prepare(sql).get(...args),
    all = (sql, ...args) => db.prepare(sql).all(...args),
    run = (sql, ...args) => db.prepare(sql).run(...args);
  const limiter = new Map();
  function limit(ip, kind, max, window = 60000) {
    const key = kind + ip,
      now = Date.now();
    let v = limiter.get(key);
    if (!v || v.until < now) {
      v = { count: 0, until: now + window };
      limiter.set(key, v);
    }
    if (++v.count > max)
      throw error(429, "Слишком много запросов. Попробуйте позже.");
    if (limiter.size > 10000)
      for (const [k, v] of limiter) if (v.until < now) limiter.delete(k);
  }
  async function engine(body) {
    const response = await fetch(engineUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok)
      throw error(
        422,
        "Некорректные данные календаря: " + (result.error || "ошибка расчёта"),
      );
    return result;
  }
  function validate(data) {
    if (data?.format !== "workcalendar-backup" || data.version !== 1)
      throw error(422, "Неподдерживаемый формат копии");
    for (const key of [
      "shifts",
      "rates",
      "notes",
      "payments",
      "accruals",
      "absences",
      "templates",
      "assignments",
      "holidays",
      "payoutRules",
    ])
      if (!Array.isArray(data[key]) || data[key].length > 50000)
        throw error(422, "Некорректный список " + key);
    if (!data.settings) throw error(422, "Отсутствуют настройки");
    for (const s of data.shifts) {
      for (const k of ["date", "plannedStart", "plannedEnd"])
        if (typeof s[k] !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(s[k]))
          throw error(422, "Некорректная дата смены");
      for (const pair of [
        ["plannedStart", "plannedEnd"],
        ["actualStart", "actualEnd"],
      ])
        if (
          s[pair[0]] &&
          s[pair[1]] &&
          Math.abs(
            Date.parse(s[pair[1]] + "Z") - Date.parse(s[pair[0]] + "Z"),
          ) >
            31 * 86400000
        )
          throw error(422, "Смена длиннее 31 дня не поддерживается");
    }
    const queue = [data];
    while (queue.length) {
      const value = queue.pop();
      if (value && typeof value === "object") {
        for (const child of Object.values(value)) queue.push(child);
      } else if (typeof value === "number" && !Number.isSafeInteger(value))
        throw error(422, "Число вне поддерживаемого диапазона");
    }
  }
  const state = (user) => {
    const x = q("SELECT * FROM states WHERE user_id=?", user.id);
    return { revision: x?.revision || 0, data: x ? JSON.parse(x.json) : null };
  };
  async function body(req) {
    if (!(req.headers["content-type"] || "").startsWith("application/json"))
      throw error(415, "Ожидается JSON");
    let bytes = 0,
      parts = [];
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 8 * 1024 * 1024) throw error(413, "Копия больше 8 МБ");
      parts.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(parts).toString());
    } catch {
      throw error(400, "Некорректный JSON");
    }
  }
  const cookie = (res, value, maxAge) =>
    res.setHeader(
      "Set-Cookie",
      `wc_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
    );
  async function session(res, user) {
    const token = randomBytes(32).toString("base64url");
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      hash(token),
      user.id,
      Date.now() + 30 * 86400000,
    );
    cookie(res, token, 30 * 86400);
  }
  const auth = (req) => {
    const token = (req.headers.cookie || "").match(
      /(?:^|;\s*)wc_session=([^;]+)/,
    )?.[1];
    return token
      ? q(
          "SELECT users.id,users.name FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?",
          hash(token),
          Date.now(),
        )
      : null;
  };
  const send = (res, status, value) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  };
  async function push(subscription, payload) {
    try {
      await webpush.sendNotification(
        JSON.parse(subscription.json),
        JSON.stringify(payload),
        { TTL: 3600, timeout: 10000 },
      );
      return true;
    } catch (e) {
      if (e.statusCode === 410 || e.statusCode === 404)
        run(
          "DELETE FROM subscriptions WHERE endpoint=?",
          subscription.endpoint,
        );
      return false;
    }
  }
  let scheduling = false;
  async function tick() {
    if (scheduling) return;
    scheduling = true;
    try {
      const users = all("SELECT DISTINCT user_id FROM subscriptions");
      for (const { user_id } of users) {
        try {
          const current = state({ id: user_id });
          if (!current.data) continue;
          const zone = current.data.web?.timeZone || "Europe/Moscow";
          const now = new Date(Date.now() - 120000);
          const parts = new Intl.DateTimeFormat("sv-SE", {
            timeZone: zone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23",
          })
            .format(now)
            .replace(" ", "T");
          const delivered = all(
            "SELECT key FROM delivered WHERE user_id=?",
            user_id,
          ).map((x) => x.key);
          const result = await engine({
            data: current.data,
            now: parts,
            delivered,
          });
          for (const n of result.notifications || [])
            if (n.at <= Date.now() && n.at >= Date.now() - 600000) {
              const subscriptions = all(
                "SELECT * FROM subscriptions WHERE user_id=?",
                user_id,
              );
              const successes = await Promise.all(
                subscriptions.map((s) =>
                  push(s, {
                    title: n.title,
                    body: n.text,
                    url: n.url,
                    tag: n.key,
                  }),
                ),
              );
              if (successes.some(Boolean))
                run(
                  "INSERT OR IGNORE INTO delivered VALUES(?,?,?)",
                  user_id,
                  n.key,
                  Date.now(),
                );
            }
        } catch (e) {
          console.error(
            "Reminder calculation failed for account",
            user_id,
            e.message,
          );
        }
      }
      run("DELETE FROM sessions WHERE expires<?", Date.now());
      run("DELETE FROM delivered WHERE sent<?", Date.now() - 90 * 86400000);
    } finally {
      scheduling = false;
    }
  }
  const server = createServer(async (req, res) => {
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "same-origin");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      );
      const url = new URL(req.url, origin),
        path = url.pathname,
        ip =
          req.headers["x-forwarded-for"]?.split(",").at(-1)?.trim() ||
          req.socket.remoteAddress;
      if (path.startsWith("/api/")) {
        if (!["GET", "HEAD"].includes(req.method)) {
          if (req.headers.origin && req.headers.origin !== origin)
            throw error(403, "Недопустимый источник запроса");
          if (req.headers["sec-fetch-site"] === "cross-site")
            throw error(403, "Недопустимый источник запроса");
        }
        if (path === "/api/health") {
          let engineReady = false;
          try {
            engineReady = (
              await fetch(engineUrl, { signal: AbortSignal.timeout(3000) })
            ).ok;
          } catch {}
          return send(res, engineReady ? 200 : 503, {
            ok: engineReady,
            version: "1.0.0",
          });
        }
        if (path === "/api/compute" && req.method === "POST") {
          limit(ip, "compute", 100);
          const value = await body(req);
          validate(value.data);
          return send(res, 200, await engine(value));
        }
        if (path === "/api/push-key" && req.method === "GET")
          return send(res, 200, { publicKey: vapid.publicKey });
        if (
          ["/api/register", "/api/login"].includes(path) &&
          req.method === "POST"
        ) {
          limit(ip, "auth", 20, 15 * 60000);
          const value = await body(req),
            name = String(value.name || "")
              .trim()
              .toLowerCase(),
            password = String(value.password || "");
          if (
            !/^[a-z0-9_.-]{3,48}$/.test(name) ||
            password.length < 10 ||
            password.length > 128
          )
            throw error(
              400,
              "Логин: 3–48 латинских букв, цифр, . _ -. Пароль: от 10 до 128 символов.",
            );
          let user = q("SELECT * FROM users WHERE name=?", name);
          if (path === "/api/register") {
            limit(ip, "register", 5, 3600000);
            if (user) throw error(409, "Этот логин уже занят");
            const salt = randomBytes(16).toString("hex"),
              derived = (
                await scrypt(password, salt, 64, {
                  N: 32768,
                  maxmem: 128 * 1024 * 1024,
                })
              ).toString("hex");
            try {
              const inserted = run(
                "INSERT INTO users(name,salt,password,created) VALUES(?,?,?,?)",
                name,
                salt,
                derived,
                Date.now(),
              );
              user = { id: Number(inserted.lastInsertRowid), name };
            } catch {
              throw error(409, "Этот логин уже занят");
            }
          } else {
            const derived = await scrypt(
              password,
              user?.salt || "constant-dummy-salt",
              64,
              { N: 32768, maxmem: 128 * 1024 * 1024 },
            );
            if (
              !user ||
              !timingSafeEqual(derived, Buffer.from(user.password, "hex"))
            )
              throw error(401, "Неверный логин или пароль");
          }
          await session(res, user);
          return send(res, 200, {
            user: { id: user.id, name: user.name },
            ...state(user),
          });
        }
        const user = auth(req);
        if (path === "/api/me" && req.method === "GET")
          return send(res, 200, { user });
        if (path === "/api/logout" && req.method === "POST") {
          const token = (req.headers.cookie || "").match(
            /wc_session=([^;]+)/,
          )?.[1];
          if (token) run("DELETE FROM sessions WHERE token=?", hash(token));
          cookie(res, "", 0);
          return send(res, 200, { ok: true });
        }
        if (!user) throw error(401, "Войдите для синхронизации");
        if (
          path === "/api/state" &&
          req.headers["x-calendar-account"] &&
          String(user.id) !== req.headers["x-calendar-account"]
        )
          throw error(
            401,
            "Аккаунт изменился в другой вкладке. Войдите снова.",
          );
        if (path === "/api/state" && req.method === "GET")
          return send(res, 200, state(user));
        if (path === "/api/state" && req.method === "PUT") {
          limit(ip, "save", 100);
          const value = await body(req);
          validate(value.data);
          await engine({ data: value.data });
          const current = state(user);
          if (
            !Number.isInteger(value.revision) ||
            current.revision !== value.revision
          )
            return send(res, 409, {
              error: "Данные изменились на другом устройстве",
              ...current,
            });
          const serialized = JSON.stringify(value.data),
            revision = current.revision + 1,
            now = Date.now();
          db.exec("BEGIN IMMEDIATE");
          try {
            if (current.data)
              run(
                "INSERT INTO history VALUES(?,?,?,?)",
                user.id,
                current.revision,
                JSON.stringify(current.data),
                now,
              );
            run(
              "INSERT INTO states VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,json=excluded.json,updated=excluded.updated",
              user.id,
              revision,
              serialized,
              now,
            );
            run(
              "DELETE FROM history WHERE user_id=? AND revision<?",
              user.id,
              revision - 10,
            );
            db.exec("COMMIT");
          } catch (e) {
            db.exec("ROLLBACK");
            throw e;
          }
          return send(res, 200, { revision });
        }
        if (path === "/api/subscriptions" && req.method === "POST") {
          const sub = await body(req);
          let endpoint;
          try {
            endpoint = new URL(sub.endpoint);
          } catch {
            throw error(400, "Неверная push-подписка");
          }
          const host = endpoint.hostname;
          if (
            endpoint.protocol !== "https:" ||
            endpoint.port ||
            ![
              "fcm.googleapis.com",
              "updates.push.services.mozilla.com",
              "web.push.apple.com",
            ].some((h) => host === h || host.endsWith("." + h)) ||
            !sub.keys?.p256dh ||
            !sub.keys?.auth
          )
            throw error(400, "Неподдерживаемый push-сервис");
          if (
            all("SELECT endpoint FROM subscriptions WHERE user_id=?", user.id)
              .length >= 10 &&
            !q(
              "SELECT endpoint FROM subscriptions WHERE endpoint=?",
              sub.endpoint,
            )
          )
            throw error(400, "Максимум 10 устройств");
          run(
            "INSERT INTO subscriptions VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,json=excluded.json",
            sub.endpoint,
            user.id,
            JSON.stringify(sub),
          );
          return send(res, 200, { ok: true });
        }
        if (path === "/api/subscriptions" && req.method === "DELETE") {
          const value = await body(req);
          run(
            "DELETE FROM subscriptions WHERE endpoint=? AND user_id=?",
            value.endpoint,
            user.id,
          );
          return send(res, 200, { ok: true });
        }
        if (path === "/api/notifications/test" && req.method === "POST") {
          limit(ip, "testpush", 5);
          const subs = all(
            "SELECT * FROM subscriptions WHERE user_id=?",
            user.id,
          );
          const sent = await Promise.all(
            subs.map((s) =>
              push(s, {
                title: "Рабочий календарь",
                body: "Уведомления подключены. Напомним о сменах и выплатах.",
                url: "/",
                tag: "test",
              }),
            ),
          );
          return send(res, 200, { sent: sent.filter(Boolean).length });
        }
        throw error(404, "Адрес не найден");
      }
      if (!["GET", "HEAD"].includes(req.method))
        throw error(405, "Метод не поддерживается");
      const dist = options.dist || resolve(root, "dist");
      let target = resolve(dist, "." + decodeURIComponent(path));
      if (!target.startsWith(dist + "/")) target = resolve(dist, "index.html");
      if (!existsSync(target) || !statSync(target).isFile()) {
        if (extname(path)) throw error(404, "Файл не найден");
        target = resolve(dist, "index.html");
      }
      const mime = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
        ".ttf": "font/ttf",
        ".otf": "font/otf",
      };
      res.writeHead(200, {
        "Content-Type": mime[extname(target)] || "application/octet-stream",
        "Cache-Control": path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
        ...(path === "/sw.js" ? { "Service-Worker-Allowed": "/" } : {}),
      });
      res.end(req.method === "HEAD" ? undefined : readFileSync(target));
    } catch (e) {
      if (!res.headersSent)
        send(res, e.status || 503, {
          error: e.status
            ? e.message
            : "Сервер временно недоступен. Данные на устройстве сохранены.",
        });
      else res.end();
      if (!e.status) console.error(e);
    }
  });
  const timer = options.scheduler === false ? null : setInterval(tick, 30000);
  timer?.unref();
  return {
    server,
    db,
    tick,
    close: async () => {
      if (timer) clearInterval(timer);
      await new Promise((r) => server.close(r));
      db.close();
    },
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const app = await createApp();
  app.server.listen(
    Number(process.env.PORT) || 3211,
    process.env.HOST || "127.0.0.1",
    () => console.log("Work Calendar API ready"),
  );
}
