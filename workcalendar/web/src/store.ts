import { useEffect, useRef, useState } from "react";
import { openDB } from "idb";
import { Backup, blank, normalize, Row, stamp } from "./model";
export const database = openDB("work-calendar-web", 1, {
  upgrade(db) {
    db.createObjectStore("state");
    db.createObjectStore("fonts", { keyPath: "id" });
  },
});
export async function api(
  path: string,
  body?: any,
  method?: string,
  accountId?: number,
) {
  const res = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(accountId ? { "X-Calendar-Account": String(accountId) } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const value = await res.json();
  if (!res.ok)
    throw Object.assign(Error(value.error || "Ошибка сервера"), {
      status: res.status,
      value,
    });
  return value;
}
export function download(
  data: BlobPart,
  name: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const exportBackup = (data: Backup) =>
  download(
    JSON.stringify({ ...data, createdAt: stamp() }, null, 2),
    "workcalendar-" + new Date().toISOString().slice(0, 10) + ".json",
  );
type Envelope = {
  data: Backup;
  revision: number;
  dirty: boolean;
  account: Row | null;
  generation: number;
};
export function useCalendar() {
  const [snapshot, setSnapshot] = useState<Envelope | null>(null),
    [status, setStatus] = useState("На устройстве"),
    [conflict, setConflict] = useState<Row | null>(null),
    [online, setOnline] = useState(navigator.onLine),
    [error, setError] = useState(""),
    [needsLogin, setNeedsLogin] = useState(false);
  const current = useRef<Envelope | null>(null),
    busy = useRef(false),
    persistQueue = useRef(Promise.resolve()),
    conflictRef = useRef<Row | null>(null),
    loginRequired = useRef(false),
    authEpoch = useRef(0);
  function requireLogin(value: boolean) {
    loginRequired.current = value;
    setNeedsLogin(value);
  }
  function persist(next: Envelope) {
    current.current = next;
    setSnapshot(next);
    persistQueue.current = persistQueue.current
      .then(async () => {
        await (await database).put("state", next, "calendar");
      })
      .catch(() =>
        setError(
          "Не удалось сохранить данные на устройстве. Скачайте резервную копию.",
        ),
      );
  }
  const stopConflict = (value: Row | null) => {
    conflictRef.current = value;
    setConflict(value);
  };
  function mutate(change: (data: Backup) => void) {
    const old = current.current;
    if (!old) return;
    const data = structuredClone(old.data);
    change(data);
    data.createdAt = stamp();
    persist({ ...old, data, dirty: true, generation: old.generation + 1 });
    setStatus(
      old.account ? "Ожидает синхронизации" : "Сохранено на устройстве",
    );
  }
  async function reconcile(remote: Row, account: Row) {
    const local = current.current!;
    // A GET started before our last successful PUT can arrive afterwards.
    // It must never roll back the acknowledged revision or saved data.
    if (local.account?.id === account.id && remote.revision < local.revision)
      return;
    if (
      remote.data &&
      local.dirty &&
      !(local.account?.id === account.id && remote.revision === local.revision)
    ) {
      stopConflict({ ...remote, account });
      setStatus("Нужно выбрать версию");
      return;
    }
    if (
      local.dirty &&
      local.account?.id === account.id &&
      remote.revision === local.revision
    ) {
      setStatus("Ожидает синхронизации");
      return;
    }
    if (remote.data)
      persist({
        data: normalize(remote.data),
        revision: remote.revision,
        dirty: false,
        account,
        generation: local.generation + 1,
      });
    else
      persist({
        ...local,
        revision: 0,
        dirty: true,
        account,
        generation: local.generation + 1,
      });
    setStatus(remote.data ? "Синхронизировано" : "Ожидает синхронизации");
  }
  async function sync() {
    const local = current.current;
    if (
      !local?.account ||
      loginRequired.current ||
      busy.current ||
      conflictRef.current ||
      !navigator.onLine
    )
      return;
    busy.current = true;
    const epoch = authEpoch.current;
    try {
      if (local.dirty) {
        setStatus("Сохраняем на сервер…");
        const result = await api(
          "state",
          { revision: local.revision, data: local.data },
          "PUT",
          local.account.id,
        );
        if (epoch !== authEpoch.current) return;
        const next = current.current!;
        if (next.account?.id === local.account.id)
          persist({
            ...next,
            revision: result.revision,
            dirty: next.generation !== local.generation,
          });
        setStatus(
          next.generation === local.generation
            ? "Синхронизировано"
            : "Ожидает синхронизации",
        );
        const channel = new BroadcastChannel("work-calendar");
        channel.postMessage({ revision: result.revision });
        channel.close();
      } else {
        const remote = await api("state", undefined, "GET", local.account.id);
        if (epoch !== authEpoch.current) return;
        const next = current.current!;
        if (
          next.account?.id === local.account.id &&
          remote.revision > next.revision
        )
          await reconcile(remote, local.account);
        else if (remote.revision === next.revision && !next.dirty)
          setStatus("Синхронизировано");
      }
    } catch (e: any) {
      if (epoch !== authEpoch.current) return;
      if (e.status === 409) {
        stopConflict({ ...e.value, account: local.account });
        setStatus("Нужно выбрать версию");
      } else if (e.status === 401) {
        requireLogin(true);
        setStatus("Войдите снова для синхронизации");
      } else setStatus("Локально · сервер недоступен");
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await (await database).get("state", "calendar");
        if (!mounted) return;
        const initial = saved
          ? { ...saved, data: normalize(saved.data) }
          : {
              data: blank(),
              revision: 0,
              dirty: false,
              account: null,
              generation: 0,
            };
        current.current = initial;
        setSnapshot(initial);
        try {
          const epoch = authEpoch.current;
          const { user } = await api("me");
          if (epoch !== authEpoch.current) return;
          if (!user && current.current?.account) {
            requireLogin(true);
            setStatus("Войдите снова для синхронизации");
          }
          if (user) {
            if (initial.account?.id === user.id)
              await reconcile(
                await api("state", undefined, "GET", user.id),
                user,
              );
            else if ((await api("state")).data)
              stopConflict({ ...(await api("state")), account: user });
            else
              persist({
                ...current.current!,
                account: user,
                revision: 0,
                dirty: true,
              });
          }
        } catch {
          setStatus(
            initial.account
              ? "Локально · нет связи"
              : "Сохранено на устройстве",
          );
        }
      } catch {
        setError(
          "Хранилище браузера недоступно. Разрешите сохранение данных для этого сайта.",
        );
      }
    })();
    const on = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) {
        sync();
        setTimeout(sync, 1500);
      }
    };
    const visible = () => {
      if (document.visibilityState === "visible") sync();
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    document.addEventListener("visibilitychange", visible);
    return () => {
      mounted = false;
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  useEffect(() => {
    if (!snapshot?.dirty) return;
    const timer = setTimeout(sync, 900);
    return () => clearTimeout(timer);
  }, [snapshot?.generation, snapshot?.dirty, snapshot?.revision, online]);
  useEffect(() => {
    let lastCheck = 0;
    const timer = setInterval(() => {
      if (current.current?.dirty || Date.now() - lastCheck > 45000) {
        lastCheck = Date.now();
        sync();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, []);
  // Cross-tab revisions use the same conflict path as another device; edits are never silently overwritten.
  useEffect(() => {
    const channel = new BroadcastChannel("work-calendar");
    channel.onmessage = () => {
      sync();
    };
    return () => channel.close();
  }, []);
  async function login(name: string, password: string, register: boolean) {
    authEpoch.current++;
    const result = await api(register ? "register" : "login", {
      name,
      password,
    });
    requireLogin(false);
    const local = current.current!;
    if (result.data && local.account?.id === result.user.id) {
      await reconcile(result, result.user);
      return;
    }
    if (result.data) {
      if (
        [
          "shifts",
          "notes",
          "rates",
          "payments",
          "absences",
          "accruals",
          "assignments",
        ].some((k) => local.data[k].length)
      )
        stopConflict({ ...result, account: result.user });
      else {
        persist({
          ...local,
          data: normalize(result.data),
          account: result.user,
          revision: result.revision,
          dirty: false,
        });
        setStatus("Синхронизировано");
      }
    } else {
      persist({
        ...local,
        account: result.user,
        revision: 0,
        dirty: true,
        generation: local.generation + 1,
      });
      setStatus("Ожидает синхронизации");
    }
  }
  function resolveConflict(useLocal: boolean) {
    const remote = conflictRef.current;
    if (!remote) return;
    exportBackup(current.current!.data);
    const local = current.current!;
    persist({
      data: useLocal ? local.data : normalize(remote.data),
      account: remote.account,
      revision: remote.revision,
      dirty: useLocal,
      generation: local.generation + 1,
    });
    stopConflict(null);
    setStatus(useLocal ? "Ожидает синхронизации" : "Синхронизировано");
  }
  async function logout() {
    authEpoch.current++;
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const subscription = await reg?.pushManager?.getSubscription();
      if (subscription) {
        try {
          await api(
            "subscriptions",
            { endpoint: subscription.endpoint },
            "DELETE",
          );
        } catch (e: any) {
          if (e.status !== 401) throw e;
        }
        await subscription.unsubscribe();
      }
    }
    await api("logout", {});
    requireLogin(false);
    persist({
      data: blank(),
      account: null,
      revision: 0,
      dirty: false,
      generation: current.current!.generation + 1,
    });
    setStatus("На устройстве");
  }
  return {
    needsLogin,
    data: snapshot?.data,
    account: snapshot?.account,
    dirty: snapshot?.dirty,
    mutate,
    status: online ? status : "Без интернета · на устройстве",
    online,
    error,
    conflict,
    resolveConflict,
    login,
    logout,
    sync,
  };
}
