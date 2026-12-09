import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
  type CSSProperties,
} from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  CalendarDays,
  LayoutGrid,
  Wallet,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Pencil,
  X,
  StickyNote,
  ArrowUpRight,
  ArrowDownToLine,
  Upload,
  Cloud,
  CloudOff,
  Bell,
  Smartphone,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Clock3,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Menu,
  CircleHelp,
} from "lucide-react";
import {
  Backup,
  Row,
  active,
  applySchedule,
  calculatePay,
  dateAdd,
  generate,
  holiday,
  hours,
  id,
  makePattern,
  minor,
  money,
  monthAdd,
  monthDays,
  normalize,
  payTotal,
  planned,
  payouts,
  stamp,
  summary,
  today,
} from "./model";
import { api, database, download, exportBackup, useCalendar } from "./store";
import { builtins, importFont, loadFonts } from "./fonts";
const labels: Record<string, string> = {
  CONFIRMED: "Учтено",
  MISSED: "Пропуск",
  CANCELLED: "Отменена",
  MOVED: "Перенесена",
  COVERED: "Отсутствие",
  PLANNED: "Смена",
  VACATION: "Отпуск",
  SICK: "Больничный",
  UNPAID: "Без оплаты",
  OTHER: "Отсутствие",
};
const dateTitle = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" },
) =>
  new Intl.DateTimeFormat("ru-RU", options).format(
    new Date(date + "T12:00:00"),
  );
const time = (x: string) => x?.slice(11, 16) || "";
const nowLocal = (zone: string) =>
  Temporal.Now.zonedDateTimeISO(zone).toPlainDateTime().toString();
const nav = [
  { id: "calendar", title: "Календарь", icon: CalendarDays },
  { id: "schedule", title: "График", icon: LayoutGrid },
  { id: "finance", title: "Финансы", icon: Wallet },
  { id: "settings", title: "Настройки", icon: Settings2 },
];
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Input({ label, hint, ...props }: any) {
  return (
    <Field label={label} hint={hint}>
      <input aria-label={label} {...props} />
    </Field>
  );
}
function Select({ label, children, ...props }: any) {
  return (
    <Field label={label}>
      <select aria-label={label} {...props}>
        {children}
      </select>
    </Field>
  );
}
function Toggle({
  title,
  hint,
  value,
  onChange,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onChange: (x: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
function Form({
  children,
  onSubmit,
  label = "Сохранить",
}: {
  children: ReactNode;
  onSubmit: (f: FormData) => any;
  label?: string;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSubmit(new FormData(e.currentTarget));
    } catch (e: any) {
      setError(e.message || "Не удалось сохранить");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button className="primary wide" disabled={busy} type="submit">
        {busy ? "Сохраняем…" : label}
        <Check size={17} />
      </button>
    </form>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="modal-title">
        <h2>{title}</h2>
        <button className="icon" aria-label="Закрыть" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="modal-content">{children}</div>
    </dialog>
  );
}
function Stat({
  title,
  value,
  hint,
  accent = false,
}: {
  title: string;
  value: ReactNode;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className={"stat " + (accent ? "accent" : "")}>
      <small>{title}</small>
      <strong>{value}</strong>
      {hint && <span>{hint}</span>}
    </div>
  );
}
function Empty({ icon: Icon = CalendarDays, title, text, children }: any) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={28} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
function replace(rows: Row[], value: Row, key = "id") {
  const at = rows.findIndex((x) => x[key] === value[key]);
  if (at < 0) rows.push(value);
  else rows[at] = value;
}
export default function App() {
  const store = useCalendar(),
    { data, mutate } = store;
  const [tab, setTab] = useState("calendar"),
    [month, setMonth] = useState(today().slice(0, 7)),
    [selected, setSelected] = useState(today()),
    [modal, setModal] = useState<Row | null>(null),
    [toast, setToast] = useState(""),
    [fontList, setFontList] = useState<Row[]>([]),
    [serverCalc, setServerCalc] = useState<Row | null>(null),
    [installPrompt, setInstallPrompt] = useState<any>(null),
    [pushState, setPushState] = useState(""),
    [updateReady, setUpdateReady] = useState<ServiceWorker | null>(null);
  const [financeTab, setFinanceTab] = useState("payouts"),
    [search, setSearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null),
    fontRef = useRef<HTMLInputElement>(null);
  function notify(message: string) {
    setToast(message);
  }
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    loadFonts().then(setFontList);
    const fn = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", fn);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) setUpdateReady(reg.waiting);
          reg.addEventListener("updatefound", () => {
            reg.installing?.addEventListener("statechange", () => {
              if (reg.waiting && navigator.serviceWorker.controller)
                setUpdateReady(reg.waiting);
            });
          });
        })
        .catch(() => {});
    }
    return () => window.removeEventListener("beforeinstallprompt", fn);
  }, []);
  const chosenFont = useMemo(
    () =>
      data
        ? fontList.find((f) => f.id === data.settings.calendar.customFontId) ||
          builtins.find((f) => f.id === data.settings.calendar.font) ||
          builtins[0]
        : builtins[0],
    [data?.settings.calendar, fontList],
  );
  const english = chosenFont.englishOnly,
    locale = english ? "en-GB" : "ru-RU";
  useEffect(() => {
    if (!data) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        data.settings.theme === "SYSTEM"
          ? media.matches
            ? "dark"
            : "light"
          : data.settings.theme === "LIGHT"
            ? "light"
            : "dark";
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [data?.settings.theme]);
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api("compute", { data, month })
        .then((result) => {
          if (!cancelled) setServerCalc({ data, month, ...result });
        })
        .catch(() => {});
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [data, month, store.online]);
  useEffect(() => {
    if (!data) return;
    const url = new URL(location.href),
      shift = data.shifts.find(
        (s) => String(s.id) === url.searchParams.get("shift"),
      );
    if (shift) {
      setSelected(shift.date);
      setMonth(shift.date.slice(0, 7));
      setModal({ type: "confirm", shift });
      history.replaceState({}, "", "/");
    }
    const key = url.searchParams.get("payout");
    if (key) {
      const item = [-2, -1, 0, 1, 2]
        .flatMap((offset) => payouts(data, monthAdd(month, offset)))
        .find((p) => p.key === key);
      if (item) {
        setSelected(item.date);
        setMonth(item.date.slice(0, 7));
        setModal({ type: "payment", payout: item });
        history.replaceState({}, "", "/");
      }
    }
  }, [!!data]);
  const computed = useMemo(() => {
    if (!data) return null;
    return serverCalc?.data === data && serverCalc.month === month
      ? serverCalc
      : {
          summary: summary(data, month + "-01", month + "-" + monthDays(month)),
          payouts: payouts(data, month),
        };
  }, [data, month, serverCalc]);
  if (!data || !computed)
    return (
      <div className="loading">
        <CalendarDays size={36} />
        <h1>Рабочий календарь</h1>
        <p>{store.error || "Открываем ваш календарь…"}</p>
      </div>
    );
  const d = data,
    close = () => setModal(null),
    currency = d.settings.currency || "₽",
    total = computed.summary,
    visibleShifts = d.shifts.filter((s) => s.status !== "DELETED"),
    dayShifts = visibleShifts.filter((s) => s.date === selected),
    dayNote = d.notes.find((n) => n.date === selected),
    dayPayouts = computed.payouts.filter((p: Row) => p.date === selected),
    dayAbsence = d.absences.find(
      (a) => a.startDate <= selected && a.endDate >= selected,
    ),
    now = nowLocal(d.web.timeZone),
    currentDate = now.slice(0, 10);
  const fontFamily = chosenFont.bytes
    ? "UserFont" + chosenFont.id
    : chosenFont.family || "Inter";
  function selectDay(date: string) {
    setSelected(date);
    if (!date.startsWith(month)) setMonth(date.slice(0, 7));
  }
  function changeMonth(n: number) {
    const next = monthAdd(month, n);
    setMonth(next);
    setSelected(
      next +
        "-" +
        String(Math.min(Number(selected.slice(-2)), monthDays(next))).padStart(
          2,
          "0",
        ),
    );
  }
  function setting(section: string, key: string, value: any) {
    mutate((x) => {
      if (section)
        x.settings[section] = { ...x.settings[section], [key]: value };
      else x.settings[key] = value;
    });
  }
  function shiftState(s: Row) {
    if (s.status === "PLANNED")
      return now >= s.plannedEnd
        ? "awaiting"
        : now >= s.plannedStart
          ? "inprogress"
          : "planned";
    return s.status.toLowerCase();
  }
  function stateLabel(s: Row) {
    const v = shiftState(s);
    return v === "awaiting"
      ? "Не отмечено"
      : v === "inprogress"
        ? "Идёт"
        : labels[s.status || "PLANNED"];
  }
  function saveNote(text: string) {
    mutate((x) => {
      x.notes = x.notes.filter((n) => n.date !== selected);
      if (text.trim())
        x.notes.push({ date: selected, text: text.trim(), updatedAt: stamp() });
    });
    close();
    notify("Заметка сохранена");
  }
  async function enablePush() {
    try {
      if (!store.account) {
        setModal({ type: "account" });
        notify("Для уведомлений нужен вход: напоминания отправляет сервер");
        return;
      }
      const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const installed =
        matchMedia("(display-mode: standalone)").matches ||
        (navigator as any).standalone;
      if (ios && !installed) {
        setModal({ type: "install" });
        notify("На iPhone сначала добавьте календарь на экран «Домой»");
        return;
      }
      if (!("PushManager" in window) || !("Notification" in window))
        throw Error(
          "Этот браузер не поддерживает push. Откройте установленный календарь в Safari на iOS 16.4+ или в современном браузере.",
        );
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw Error(
          "Уведомления не разрешены. Их можно включить в настройках браузера.",
        );
      const registration = await navigator.serviceWorker.ready,
        { publicKey } = await api("push-key");
      const key = Uint8Array.from(
        atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0),
      );
      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        }));
      await api("subscriptions", subscription.toJSON());
      setPushState("Уведомления подключены на этом устройстве");
      notify("Уведомления подключены");
    } catch (e: any) {
      setPushState(e.message);
    }
  }
  const first = Temporal.PlainDate.from(month + "-01"),
    start = dateAdd(
      first.toString(),
      -(
        first.dayOfWeek -
        (d.settings.calendar.firstDayOfWeek === "SUNDAY" ? 7 : 1) +
        7
      ) % 7,
    ),
    days = Array.from({ length: 42 }, (_, i) => dateAdd(start, i));
  const weekdays =
    d.settings.calendar.firstDayOfWeek === "SUNDAY"
      ? [7, 1, 2, 3, 4, 5, 6]
      : [1, 2, 3, 4, 5, 6, 7];
  const received = d.payments
    .filter((p) => p.date.startsWith(month))
    .reduce((n, p) => n + p.amount, 0);
  return (
    <div
      className="app"
      style={
        {
          "--calendar-font": `"${fontFamily}", Inter, sans-serif`,
        } as CSSProperties
      }
    >
      <aside className="sidebar">
        <a href="/" className="brand">
          <img src="/icons/icon-192.png" alt="" />
          <span>
            Рабочий
            <br />
            <b>календарь</b>
          </span>
        </a>
        <span className="side-label">ВАШЕ РАБОЧЕЕ ВРЕМЯ</span>
        <nav aria-label="Главная навигация">
          {nav.map((n) => (
            <button
              key={n.id}
              className={tab === n.id ? "active" : ""}
              onClick={() => setTab(n.id)}
            >
              <n.icon size={21} />
              <span>{n.title}</span>
              {tab === n.id && <i />}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <button
            className="install-side"
            onClick={() => setModal({ type: "install" })}
          >
            <Smartphone size={20} />
            <span>
              Всегда под рукой<small>Установить на устройство</small>
            </span>
            <ArrowUpRight size={17} />
          </button>
          <button
            className="account-side"
            onClick={() => setModal({ type: "account" })}
          >
            <div className="avatar">
              {store.account?.name[0]?.toUpperCase() || <Cloud size={18} />}
            </div>
            <span>
              {store.account?.name || "Личный календарь"}
              <small>
                {store.account ? "Ваш аккаунт" : "Сохранён на устройстве"}
              </small>
            </span>
            <Settings2 size={16} />
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topline">
          <div className="mobile-brand">
            <CalendarDays size={21} />
            <span>Рабочий календарь</span>
          </div>
          <div className="breadcrumb">
            Личное пространство <span>/</span>{" "}
            {nav.find((n) => n.id === tab)?.title}
          </div>
          <button
            className="sync-status"
            onClick={() =>
              store.account && !store.needsLogin
                ? store.sync()
                : setModal({ type: "account" })
            }
          >
            {store.online ? <Cloud size={15} /> : <CloudOff size={15} />}
            <span>{store.status}</span>
          </button>
        </header>
        {store.error && (
          <div role="alert" className="banner error">
            {store.error}
            <button onClick={() => exportBackup(d)}>Скачать копию</button>
          </div>
        )}
        {updateReady && (
          <div className="banner">
            Доступна новая версия календаря.
            <button
              onClick={() => {
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  () => location.reload(),
                  { once: true },
                );
                updateReady.postMessage({ type: "SKIP_WAITING" });
              }}
            >
              Обновить
            </button>
          </div>
        )}
        <div className="page-heading">
          <div>
            <div className="eyebrow">
              {tab === "calendar"
                ? "ПЛАНИРУЙТЕ. РАБОТАЙТЕ. ОТДЫХАЙТЕ."
                : tab === "schedule"
                  ? "РИТМ ВАШЕЙ РАБОТЫ"
                  : tab === "finance"
                    ? "КАЖДЫЙ ЧАС ИМЕЕТ ЗНАЧЕНИЕ"
                    : "ВСЁ ПО-ВАШЕМУ"}
            </div>
            <h1>
              {tab === "calendar" ? (
                <span className="calendar-font">
                  {new Intl.DateTimeFormat(locale, {
                    month: "long",
                    year: "numeric",
                  }).format(new Date(month + "-02T12:00:00"))}
                </span>
              ) : (
                nav.find((n) => n.id === tab)?.title
              )}
            </h1>
          </div>
          <div className="heading-actions">
            {tab !== "settings" && (
              <>
                <button
                  className="icon"
                  title="Предыдущий месяц"
                  aria-label="Предыдущий месяц"
                  onClick={() => changeMonth(-1)}
                >
                  <ChevronLeft size={21} />
                </button>
                <button
                  className="quiet today-button"
                  onClick={() => {
                    setMonth(currentDate.slice(0, 7));
                    setSelected(currentDate);
                  }}
                >
                  Сегодня
                </button>
                <button
                  className="icon"
                  aria-label="Следующий месяц"
                  onClick={() => changeMonth(1)}
                >
                  <ChevronRight size={21} />
                </button>
                <button
                  className="icon"
                  aria-label="Выбрать месяц"
                  onClick={() => setModal({ type: "month" })}
                >
                  <CalendarDays size={20} />
                </button>
              </>
            )}
            {tab === "calendar" && (
              <button
                className="icon"
                aria-label="Поиск"
                onClick={() => setModal({ type: "search" })}
              >
                <Search size={20} />
              </button>
            )}
          </div>
        </div>
        {tab === "calendar" && (
          <>
            <section className="stats" aria-label="Сводка месяца">
              <Stat
                title="Часы · факт / план"
                value={
                  <>
                    {hours(total.workedMinutes)}{" "}
                    <em>/ {hours(total.plannedMinutes)}</em>
                  </>
                }
                hint="оплачиваемые часы"
              />
              <Stat
                title="Подтверждено"
                value={money(total.confirmedEarnings, currency)}
                hint={
                  total.forecastEarnings != null
                    ? "прогноз " + money(total.forecastEarnings, currency)
                    : "добавьте почасовую ставку"
                }
                accent
              />
              <Stat
                title="Отработано смен"
                value={
                  <>
                    {total.workedShifts} <em>из {total.scheduledShifts}</em>
                  </>
                }
                hint={
                  total.scheduledShifts
                    ? `${Math.round((total.workedShifts / total.scheduledShifts) * 100)}% от графика`
                    : "ваш график ещё не задан"
                }
              />
            </section>
            {!d.shifts.length && (
              <div className="welcome">
                <div className="welcome-symbol">
                  <LayoutGrid size={23} />
                </div>
                <div>
                  <h3>Начните с удобного графика</h3>
                  <p>
                    Выберите цикл смен, добавьте ставку — остальное посчитаем.
                  </p>
                </div>
                <button
                  className="primary"
                  onClick={() => setModal({ type: "schedule" })}
                >
                  Настроить <ArrowUpRight size={16} />
                </button>
              </div>
            )}
            <div className="calendar-layout">
              <section className="calendar-panel panel">
                <div className="weekdays">
                  {weekdays.map((n) => (
                    <span
                      className={"calendar-font " + (n >= 6 ? "weekend" : "")}
                      key={n}
                    >
                      {new Intl.DateTimeFormat(locale, {
                        weekday: "short",
                      }).format(
                        new Date(
                          "2026-06-" + String(n).padStart(2, "0") + "T12:00:00",
                        ),
                      )}
                    </span>
                  ))}
                </div>
                <div
                  className="calendar-grid"
                  role="grid"
                  aria-label="Календарь месяца"
                >
                  {days.map((day) => {
                    const shifts = visibleShifts.filter((s) => s.date === day),
                      s = shifts.find(active) || shifts[0],
                      state = s ? shiftState(s) : "",
                      note = d.notes.find((n) => n.date === day),
                      pay = computed.payouts.filter((p: Row) => p.date === day),
                      abs = d.absences.find(
                        (a) => a.startDate <= day && a.endDate >= day,
                      ),
                      hd = holiday(day, d),
                      isToday = day === currentDate,
                      isSelected = day === selected;
                    return (
                      <button
                        role="gridcell"
                        aria-selected={isSelected}
                        aria-label={
                          dateTitle(day, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          }) +
                          (s ? " · " + stateLabel(s) : "") +
                          (note ? " · заметка" : "") +
                          (pay.length ? " · выплата" : "")
                        }
                        key={day}
                        onClick={() => selectDay(day)}
                        className={[
                          "day",
                          !day.startsWith(month) ? "outside" : "",
                          isToday ? "is-today" : "",
                          isSelected ? "selected" : "",
                          s ? "shift-" + state : "",
                          abs ? "absence" : "",
                        ].join(" ")}
                      >
                        <span
                          className={
                            "day-number calendar-font " +
                            (hd.off ? "weekend" : "")
                          }
                        >
                          {Number(day.slice(-2))}
                        </span>
                        <span className="day-corner">
                          {note && <StickyNote size={11} />}
                          {(pay.length > 0 ||
                            d.payments.some((p) => p.date === day)) && (
                            <b
                              className={
                                pay.length
                                  ? pay.every((p: Row) => p.received != null)
                                    ? "received"
                                    : ""
                                  : "received"
                              }
                            >
                              {pay[0]?.kind === "ADVANCE"
                                ? "А"
                                : pay[0]?.kind === "SALARY"
                                  ? "З"
                                  : "₽"}
                            </b>
                          )}
                        </span>
                        <span className="day-info">
                          {s && (
                            <>
                              <strong>{stateLabel(s)}</strong>
                              {s.status === "CONFIRMED" &&
                              d.settings.calendar.showWorkedHours !== false ? (
                                <span>{hours(s.workedMinutes || 0)} ч</span>
                              ) : (
                                d.settings.calendar.showShiftTimes !== false &&
                                active(s) && (
                                  <span>
                                    {time(s.plannedStart)}
                                    <br />
                                    {time(s.plannedEnd)}
                                  </span>
                                )
                              )}
                              {shifts.filter(active).length > 1 && (
                                <small>
                                  +{shifts.filter(active).length - 1}
                                </small>
                              )}
                            </>
                          )}
                          {abs && !s && <strong>{labels[abs.type]}</strong>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="legend">
                  <span>
                    <i className="planned" />
                    По графику
                  </span>
                  <span>
                    <i className="confirmed" />
                    Учтено
                  </span>
                  <span>
                    <i className="awaiting" />
                    Не отмечено
                  </span>
                  <span>
                    <i className="payout" />
                    Выплата
                  </span>
                </div>
              </section>
              <aside className="day-details panel">
                <div className="detail-top">
                  <span className="eyebrow">ВЫБРАННЫЙ ДЕНЬ</span>
                  <span>{dateTitle(selected, { weekday: "long" })}</span>
                </div>
                <h2>{dateTitle(selected)}</h2>
                {holiday(selected, d).title && (
                  <p className="holiday-name">{holiday(selected, d).title}</p>
                )}
                {dayShifts.length ? (
                  dayShifts.map((s) => (
                    <div className="shift-detail" key={s.id}>
                      <div className="row between">
                        <span className={"status-badge " + shiftState(s)}>
                          {stateLabel(s)}
                        </span>
                        {s.kind === "EXTRA" && <small>Доп. смена</small>}
                        <button
                          className="icon small"
                          aria-label="Редактировать смену"
                          onClick={() => setModal({ type: "shift", shift: s })}
                        >
                          <Pencil size={16} />
                        </button>
                      </div>
                      <h3>
                        {time(s.plannedStart)} <span>—</span>{" "}
                        {time(s.plannedEnd)}
                      </h3>
                      <p>
                        {dateAdd(selected, 1) === s.plannedEnd.slice(0, 10)
                          ? "До следующего дня · "
                          : ""}
                        {hours(planned(s, d.web.timeZone))} ч по плану
                        {s.plannedBreakMinutes
                          ? " · перерыв " + s.plannedBreakMinutes + " мин"
                          : ""}
                      </p>
                      {s.title && <p>{s.title}</p>}
                      {s.status === "CONFIRMED" && (
                        <div className="worked-detail">
                          <Check size={16} />
                          <span>Учтено {hours(s.workedMinutes || 0)} ч</span>
                          <b>
                            {money(
                              payTotal(
                                s.pay ||
                                  calculatePay(d, s, s.workedMinutes || 0),
                              ),
                              currency,
                            )}
                          </b>
                        </div>
                      )}
                      {s.note && (
                        <button
                          className="note-inline"
                          onClick={() => setModal({ type: "shift", shift: s })}
                        >
                          <StickyNote size={15} />
                          <span>{s.note}</span>
                          <Pencil size={13} />
                        </button>
                      )}
                      {active(s) && (
                        <div className="row detail-actions">
                          <button
                            className="secondary"
                            onClick={() =>
                              setModal({ type: "shift", shift: s })
                            }
                          >
                            <Pencil size={15} />
                            Изменить
                          </button>
                          <button
                            className="primary"
                            onClick={() =>
                              setModal({ type: "confirm", shift: s })
                            }
                          >
                            <Check size={16} />
                            {s.status === "CONFIRMED" ? "Часы" : "Отметить"}
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="day-off">
                    <div className="rest-icon">
                      <Sun size={28} />
                    </div>
                    <h3>{dayAbsence ? labels[dayAbsence.type] : "Выходной"}</h3>
                    <p>
                      {dayAbsence
                        ? "Сохранённый период отсутствия"
                        : "В этот день нет запланированных смен"}
                    </p>
                    <button
                      className="secondary wide"
                      onClick={() => setModal({ type: "shift" })}
                    >
                      <Plus size={16} />
                      Добавить смену
                    </button>
                  </div>
                )}
                {dayAbsence && (
                  <button
                    className="note-inline"
                    onClick={() =>
                      setModal({ type: "absence", absence: dayAbsence })
                    }
                  >
                    <CalendarDays size={16} />
                    <span>
                      {labels[dayAbsence.type]} ·{" "}
                      {dateTitle(dayAbsence.startDate)} —{" "}
                      {dateTitle(dayAbsence.endDate)}
                    </span>
                    <Pencil size={14} />
                  </button>
                )}
                {d.payments
                  .filter(
                    (p) =>
                      p.date === selected &&
                      !dayPayouts.some((v: Row) => v.key === p.payoutKey),
                  )
                  .map((p) => (
                    <button
                      className="payout-inline"
                      key={"received" + p.id}
                      onClick={() => setModal({ type: "payment", payment: p })}
                    >
                      <span className="payout-icon">
                        <Check size={17} />
                      </span>
                      <span>
                        <b>{p.note || "Полученная выплата"}</b>
                        <small>{money(p.amount, currency)}</small>
                      </span>
                      <Pencil size={14} />
                    </button>
                  ))}
                {dayPayouts.map((p: Row) => (
                  <button
                    className="payout-inline"
                    key={p.key}
                    onClick={() => setModal({ type: "payment", payout: p })}
                  >
                    <span className="payout-icon">
                      <Wallet size={17} />
                    </span>
                    <span>
                      <b>{p.title}</b>
                      <small>
                        {p.received != null ? "Получено" : "Ожидается"} ·{" "}
                        {money(p.received ?? p.expected, currency)}
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
                <button
                  className="note-box"
                  onClick={() => setModal({ type: "note" })}
                >
                  <StickyNote size={17} />
                  <span>
                    {dayNote?.text || "Добавить заметку"}
                    <small>
                      {dayNote
                        ? "Нажмите, чтобы изменить"
                        : "Планы, напоминания, важные мелочи"}
                    </small>
                  </span>
                  {dayNote ? <Pencil size={14} /> : <Plus size={16} />}
                </button>
                <div className="detail-footer">
                  <button
                    className="text-button"
                    onClick={() => setModal({ type: "absence" })}
                  >
                    Отпуск / отсутствие
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setModal({ type: "holiday" })}
                  >
                    Тип дня
                  </button>
                </div>
              </aside>
            </div>
          </>
        )}
        {tab === "schedule" && (
          <>
            <section className="section-intro panel">
              <div>
                <div className="eyebrow">ПОВТОРЯЮЩИЕСЯ СМЕНЫ</div>
                <h2>График, который работает на вас</h2>
                <p>
                  5/2, 2/2, сутки через трое или свой цикл. Подтверждённые часы
                  сохранятся при изменении графика.
                </p>
              </div>
              <button
                className="primary"
                onClick={() => setModal({ type: "schedule" })}
              >
                <Plus size={17} />
                Добавить график
              </button>
            </section>
            <div className="section-header">
              <h2>Ваши графики</h2>
              <span>{d.assignments.length}</span>
            </div>
            {!d.assignments.length ? (
              <div className="panel">
                <Empty
                  title="Здесь появится ваш график"
                  text="Задайте время смены и период. Календарь заполнится автоматически."
                >
                  <button
                    className="secondary"
                    onClick={() => setModal({ type: "schedule" })}
                  >
                    Выбрать цикл смен
                  </button>
                </Empty>
              </div>
            ) : (
              <div className="cards-grid">
                {d.assignments
                  .slice()
                  .reverse()
                  .map((a) => (
                    <article className="panel schedule-card" key={a.id}>
                      <div className="row between">
                        <div className="tile-icon">
                          <LayoutGrid size={22} />
                        </div>
                        <span className="pill">
                          {a.pattern.type === "cycle"
                            ? "Цикл " + a.pattern.days.length + " дня"
                            : "По дням недели"}
                        </span>
                      </div>
                      <h3>{a.templateName}</h3>
                      <p>
                        {dateTitle(a.startDate, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        —{" "}
                        {a.endDate
                          ? dateTitle(a.endDate, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "без окончания"}
                      </p>
                      <div className="cycle-preview">
                        {(a.pattern.type === "cycle"
                          ? a.pattern.days
                          : weekdays.map(
                              (n) =>
                                a.pattern.days[
                                  [
                                    "MONDAY",
                                    "TUESDAY",
                                    "WEDNESDAY",
                                    "THURSDAY",
                                    "FRIDAY",
                                    "SATURDAY",
                                    "SUNDAY",
                                  ][n - 1]
                                ],
                            )
                        ).map((s: Row | null, i: number) => (
                          <span key={i} className={s ? "working" : ""}>
                            {s ? <Clock3 size={15} /> : <span>—</span>}
                          </span>
                        ))}
                      </div>
                      <button
                        className="secondary wide"
                        onClick={() =>
                          setModal({ type: "schedule", assignment: a })
                        }
                      >
                        Изменить с даты
                      </button>
                    </article>
                  ))}
              </div>
            )}
            <div className="section-header">
              <h2>Ближайшие неотмеченные смены</h2>
            </div>
            <div className="panel list">
              {d.shifts
                .filter((s) => s.status === "PLANNED" && s.plannedEnd < now)
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 30)
                .map((s) => (
                  <button
                    className="list-row"
                    key={s.id}
                    onClick={() => setModal({ type: "confirm", shift: s })}
                  >
                    <span className="tile-icon">
                      <Clock3 size={19} />
                    </span>
                    <span>
                      <b>{dateTitle(s.date)}</b>
                      <small>
                        {time(s.plannedStart)}–{time(s.plannedEnd)} ·{" "}
                        {hours(planned(s, d.web.timeZone))} ч
                      </small>
                    </span>
                    <span className="link-label">
                      Отметить
                      <ChevronRight size={16} />
                    </span>
                  </button>
                ))}
              {!d.shifts.some(
                (s) => s.status === "PLANNED" && s.plannedEnd < now,
              ) && (
                <p className="list-placeholder">
                  <Check size={17} />
                  Всё учтено. Неотмеченных смен нет.
                </p>
              )}
            </div>
          </>
        )}
        {tab === "finance" && (
          <>
            <section className="stats">
              <Stat
                title="Начислено за месяц"
                value={money(total.grossAccrued, currency)}
                hint="учтённые смены и корректировки"
                accent
              />
              <Stat
                title="Прогноз по графику"
                value={money(
                  total.forecastEarnings == null
                    ? null
                    : total.forecastEarnings + total.bonuses - total.deductions,
                  currency,
                )}
                hint="включая будущие смены"
              />
              <Stat
                title="Получено в этом месяце"
                value={money(received, currency)}
                hint="по датам фактических выплат"
              />
            </section>
            <div className="finance-toolbar">
              <div className="segmented">
                {[
                  ["payouts", "Выплаты"],
                  ["accruals", "Начисления"],
                  ["rates", "Ставки"],
                ].map(([key, title]) => (
                  <button
                    className={financeTab === key ? "active" : ""}
                    key={key}
                    onClick={() => setFinanceTab(key)}
                  >
                    {title}
                  </button>
                ))}
              </div>
              <button
                className="primary"
                onClick={() =>
                  setModal({
                    type:
                      financeTab === "payouts"
                        ? "payment"
                        : financeTab === "rates"
                          ? "rate"
                          : "accrual",
                  })
                }
              >
                <Plus size={16} />
                <span>Добавить</span>
              </button>
            </div>
            {financeTab === "payouts" && (
              <>
                <div className="section-header">
                  <h2>Ожидаемые выплаты</h2>
                  <button
                    className="text-button"
                    onClick={() => setModal({ type: "rules" })}
                  >
                    Настроить даты
                    <Settings2 size={15} />
                  </button>
                </div>
                <div className="panel list">
                  {computed.payouts.map((p: Row) => (
                    <button
                      className="list-row"
                      key={p.key}
                      onClick={() => setModal({ type: "payment", payout: p })}
                    >
                      <span
                        className={
                          "tile-icon " +
                          (p.received != null ? "green" : "amber")
                        }
                      >
                        <Wallet size={20} />
                      </span>
                      <span>
                        <b>{p.title}</b>
                        <small>
                          {dateTitle(p.date)} ·{" "}
                          {p.received != null
                            ? "Получено"
                            : p.estimate
                              ? "Прогноз по графику"
                              : "Ожидается"}
                        </small>
                      </span>
                      <span className="list-amount">
                        {money(p.received ?? p.expected, currency)}
                        <small>
                          {p.received != null
                            ? "Изменить сумму"
                            : "Внести сумму"}
                          <ArrowUpRight size={12} />
                        </small>
                      </span>
                    </button>
                  ))}
                  {!computed.payouts.length && (
                    <Empty
                      icon={Wallet}
                      title="Нет ожидаемых выплат"
                      text="Укажите дни аванса и зарплаты в настройках выплат."
                    />
                  )}
                </div>
                <div className="section-header">
                  <h2>История полученного</h2>
                </div>
                <div className="panel list">
                  {d.payments
                    .filter((p) => p.date.startsWith(month))
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((p) => (
                      <button
                        className="list-row"
                        key={p.id}
                        onClick={() =>
                          setModal({ type: "payment", payment: p })
                        }
                      >
                        <span className="tile-icon green">
                          <ArrowDownToLine size={19} />
                        </span>
                        <span>
                          <b>
                            {p.note ||
                              (
                                {
                                  ADVANCE: "Аванс",
                                  SALARY: "Зарплата",
                                  VACATION_PAY: "Отпускные",
                                  SICK_PAY: "Больничные",
                                } as Row
                              )[p.type] ||
                              "Выплата"}
                          </b>
                          <small>{dateTitle(p.date)}</small>
                        </span>
                        <b className="list-amount">
                          {money(p.amount, currency)}
                        </b>
                      </button>
                    ))}
                  {!d.payments.some((p) => p.date.startsWith(month)) && (
                    <p className="list-placeholder">
                      Пока нет полученных выплат за этот месяц.
                    </p>
                  )}
                </div>
              </>
            )}
            {financeTab === "accruals" && (
              <div className="panel list">
                {d.accruals
                  .filter((p) => p.date.startsWith(month))
                  .map((a) => (
                    <button
                      className="list-row"
                      key={a.id}
                      onClick={() => setModal({ type: "accrual", accrual: a })}
                    >
                      <span className="tile-icon">
                        <Wallet size={20} />
                      </span>
                      <span>
                        <b>{a.title}</b>
                        <small>
                          {dateTitle(a.date)} ·{" "}
                          {["DEDUCTION", "TAX"].includes(a.type)
                            ? "Удержание"
                            : "Начисление"}
                        </small>
                      </span>
                      <b className="list-amount">
                        {["DEDUCTION", "TAX"].includes(a.type) ? "−" : "+"}
                        {money(a.amount, currency)}
                      </b>
                    </button>
                  ))}
                {!d.accruals.some((a) => a.date.startsWith(month)) && (
                  <Empty
                    icon={Wallet}
                    title="Премии, надбавки и удержания"
                    text="Добавляйте корректировки отдельно от полученных денег, чтобы заработок не учитывался дважды."
                  />
                )}
              </div>
            )}
            {financeTab === "rates" && (
              <>
                <p className="muted">
                  Ставка действует с указанной даты. Подтверждённые суммы
                  сохраняют расчёт на момент отметки смены.
                </p>
                <div className="panel list">
                  {d.rates
                    .slice()
                    .sort((a, b) =>
                      b.effectiveFrom.localeCompare(a.effectiveFrom),
                    )
                    .map((r) => (
                      <button
                        className="list-row"
                        key={r.id}
                        onClick={() => setModal({ type: "rate", rate: r })}
                      >
                        <span className="tile-icon">
                          <Clock3 size={20} />
                        </span>
                        <span>
                          <b>{money(r.hourlyRate, currency)} / час</b>
                          <small>
                            С{" "}
                            {dateTitle(r.effectiveFrom, {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}
                          </small>
                        </span>
                        <Pencil size={16} />
                      </button>
                    ))}
                  {!d.rates.length && (
                    <Empty
                      icon={Clock3}
                      title="Сколько стоит ваш час?"
                      text="Добавьте почасовую ставку, чтобы видеть заработок и прогноз выплат."
                    >
                      <button
                        className="primary"
                        onClick={() => setModal({ type: "rate" })}
                      >
                        Добавить ставку
                      </button>
                    </Empty>
                  )}
                </div>
              </>
            )}
          </>
        )}
        {tab === "settings" && (
          <div className="settings-layout">
            <div>
              <section className="panel settings-section">
                <div className="section-header">
                  <h2>Оформление</h2>
                  <Sun size={19} />
                </div>
                <Field label="Тема">
                  <div className="theme-options">
                    {[
                      ["SYSTEM", "Как в системе", Monitor],
                      ["LIGHT", "Светлая", Sun],
                      ["DARK", "Тёмная", Moon],
                    ].map(([key, title, Icon]: any) => (
                      <button
                        key={key}
                        className={d.settings.theme === key ? "active" : ""}
                        onClick={() => setting("", "theme", key)}
                      >
                        <Icon size={21} />
                        <span>{title}</span>
                        {d.settings.theme === key && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field
                  label="Шрифт календаря"
                  hint="Для месяца, года, дней недели и чисел. Остальные подписи сохраняют читаемый шрифт."
                >
                  <select
                    aria-label="Шрифт календаря"
                    style={{ fontFamily }}
                    value={chosenFont.id}
                    onChange={(e) => {
                      const f = [...builtins, ...fontList].find(
                        (f) => f.id === e.target.value,
                      )!;
                      mutate((x) => {
                        x.settings.calendar.font = f.bytes ? "STANDARD" : f.id;
                        x.settings.calendar.customFontId = f.bytes
                          ? f.id
                          : null;
                      });
                      if (f.englishOnly)
                        notify(
                          "В шрифте нет кириллицы. Названия месяца и дней недели будут на английском.",
                        );
                    }}
                  >
                    {[...builtins, ...fontList].map((f) => (
                      <option
                        key={f.id}
                        value={f.id}
                        style={{
                          fontFamily: f.bytes ? "UserFont" + f.id : f.family,
                        }}
                      >
                        {f.title}
                        {f.englishOnly ? " · EN" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="font-preview calendar-font">
                  <span>{english ? "December 2026" : "Декабрь 2026"}</span>
                  <span>12 23 31</span>
                </div>
                <button
                  className="secondary wide"
                  onClick={() => setModal({ type: "fonts" })}
                >
                  Управление шрифтами
                </button>
              </section>
              <section className="panel settings-section">
                <div className="section-header">
                  <h2>Календарь</h2>
                  <CalendarDays size={19} />
                </div>
                <Toggle
                  title="Время смен"
                  value={d.settings.calendar.showShiftTimes !== false}
                  onChange={(v) => setting("calendar", "showShiftTimes", v)}
                />
                <Toggle
                  title="Учтённые часы"
                  value={d.settings.calendar.showWorkedHours !== false}
                  onChange={(v) => setting("calendar", "showWorkedHours", v)}
                />
                <Toggle
                  title="Праздники России"
                  hint="Производственный календарь и переносы выходных"
                  value={d.settings.russianHolidays !== false}
                  onChange={(v) => setting("", "russianHolidays", v)}
                />
                <Select
                  label="Первый день недели"
                  value={d.settings.calendar.firstDayOfWeek}
                  onChange={(e: any) =>
                    setting("calendar", "firstDayOfWeek", e.target.value)
                  }
                >
                  <option value="MONDAY">Понедельник</option>
                  <option value="SUNDAY">Воскресенье</option>
                </Select>
                <Select
                  label="Валюта"
                  value={currency}
                  onChange={(e: any) => setting("", "currency", e.target.value)}
                >
                  {["₽", "€", "$", "₴", "₸", "Br"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
                <Input
                  label="Часовой пояс"
                  defaultValue={d.web.timeZone}
                  key={d.web.timeZone}
                  onBlur={(e: any) => {
                    const zone = e.target.value;
                    try {
                      Temporal.Now.zonedDateTimeISO(zone);
                      mutate((x) => {
                        x.web.timeZone = zone;
                      });
                    } catch {
                      e.target.value = d.web.timeZone;
                      notify("Выберите действительный часовой пояс");
                    }
                  }}
                  list="zones"
                  hint="Для расчётов ночных смен и времени уведомлений"
                />
                <datalist id="zones">
                  {[
                    "Europe/Moscow",
                    "Europe/Kaliningrad",
                    "Europe/Samara",
                    "Asia/Yekaterinburg",
                    "Asia/Novosibirsk",
                    "Asia/Krasnoyarsk",
                    "Asia/Irkutsk",
                    "Asia/Yakutsk",
                    "Asia/Vladivostok",
                    "Europe/Berlin",
                    "UTC",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </datalist>
              </section>
            </div>
            <div>
              <section className="panel settings-section">
                <div className="section-header">
                  <h2>Уведомления</h2>
                  <Bell size={19} />
                </div>
                <p className="muted">
                  Напоминания отправляет сервер. На iPhone установите календарь
                  на экран «Домой» (iOS 16.4+).
                </p>
                <button className="secondary wide" onClick={enablePush}>
                  <Bell size={16} />
                  Подключить это устройство
                </button>
                {pushState && (
                  <p role="status" className="muted">
                    {pushState}
                  </p>
                )}
                <Toggle
                  title="Предлагать отметить часы"
                  value={d.settings.notifications.shiftEnd !== false}
                  onChange={(v) => setting("notifications", "shiftEnd", v)}
                />
                <Input
                  label="Смещение от конца смены, минут"
                  type="number"
                  min="-720"
                  max="720"
                  defaultValue={d.settings.notifications.shiftEndDelayMinutes || 0}
                  key={d.settings.notifications.shiftEndDelayMinutes || 0}
                  onBlur={(e: any) => {
                    const n = Number(e.target.value);
                    if (e.target.value !== "" && Number.isInteger(n) && n >= -720 && n <= 720)
                      setting("notifications", "shiftEndDelayMinutes", n);
                    else { e.target.value = String(d.settings.notifications.shiftEndDelayMinutes || 0); notify("Укажите целое число от −720 до 720"); }
                  }}
                  hint="−720 — за 12 часов до конца; 0 — в конце; 60 — через час"
                />
                <Toggle
                  title="Неотмеченные смены"
                  value={d.settings.notifications.unconfirmedReminder !== false}
                  onChange={(v) =>
                    setting("notifications", "unconfirmedReminder", v)
                  }
                />
                <Input
                  label="Время напоминания"
                  type="time"
                  value={
                    String(
                      Math.floor(
                        (d.settings.notifications.unconfirmedReminderMinute ??
                          1200) / 60,
                      ),
                    ).padStart(2, "0") +
                    ":" +
                    String(
                      (d.settings.notifications.unconfirmedReminderMinute ??
                        1200) % 60,
                    ).padStart(2, "0")
                  }
                  onChange={(e: any) =>
                    setting(
                      "notifications",
                      "unconfirmedReminderMinute",
                      Number(e.target.value.slice(0, 2)) * 60 +
                        Number(e.target.value.slice(3)),
                    )
                  }
                />
                <Toggle
                  title="Аванс и зарплата"
                  value={d.settings.notifications.payouts !== false}
                  onChange={(v) => setting("notifications", "payouts", v)}
                />
                <Input
                  label="Время уведомления о выплате"
                  type="time"
                  value={
                    String(
                      Math.floor(
                        (d.settings.notifications.payoutMinute ?? 600) / 60,
                      ),
                    ).padStart(2, "0") +
                    ":" +
                    String(
                      (d.settings.notifications.payoutMinute ?? 600) % 60,
                    ).padStart(2, "0")
                  }
                  onChange={(e: any) =>
                    setting(
                      "notifications",
                      "payoutMinute",
                      Number(e.target.value.slice(0, 2)) * 60 +
                        Number(e.target.value.slice(3)),
                    )
                  }
                />
                <button
                  className="text-button"
                  onClick={async () => {
                    try {
                      const result = await api("notifications/test", {});
                      notify(
                        result.sent
                          ? "Тестовое уведомление отправлено"
                          : "Сначала подключите уведомления на устройстве",
                      );
                    } catch (e: any) {
                      notify(e.message);
                    }
                  }}
                >
                  Проверить уведомления
                  <ArrowUpRight size={14} />
                </button>
                <button
                  className="text-button muted"
                  onClick={async () => {
                    try {
                      const r = await navigator.serviceWorker.ready,
                        s = await r.pushManager.getSubscription();
                      if (s) {
                        await api(
                          "subscriptions",
                          { endpoint: s.endpoint },
                          "DELETE",
                        );
                        await s.unsubscribe();
                      }
                      setPushState("Уведомления отключены на этом устройстве");
                    } catch (e: any) {
                      notify(e.message);
                    }
                  }}
                >
                  Отключить на этом устройстве
                </button>
              </section>
              <section className="panel settings-section">
                <div className="section-header">
                  <h2>Данные и синхронизация</h2>
                  <ShieldCheck size={19} />
                </div>
                <button
                  className="setting-link"
                  onClick={() => setModal({ type: "account" })}
                >
                  <Cloud size={20} />
                  <span>
                    <b>
                      {store.account
                        ? "Аккаунт: " + store.account.name
                        : "Подключить синхронизацию"}
                    </b>
                    <small>
                      {store.account
                        ? store.status
                        : "Один календарь на всех ваших устройствах"}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <button
                  className="setting-link"
                  onClick={() => exportBackup(d)}
                >
                  <ArrowDownToLine size={20} />
                  <span>
                    <b>Скачать резервную копию</b>
                    <small>JSON · совместим с Android-приложением</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <button
                  className="setting-link"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={20} />
                  <span>
                    <b>Восстановить из копии</b>
                    <small>
                      Перенести календарь из Android или другого браузера
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <button
                  className="setting-link"
                  onClick={() => {
                    const lines = [
                      [
                        "Дата",
                        "Начало",
                        "Конец",
                        "Статус",
                        "Часы",
                        "Начислено",
                        "Заметка",
                      ],
                      ...visibleShifts
                        .filter((s) => s.date.startsWith(month))
                        .map((s) => [
                          s.date,
                          time(s.plannedStart),
                          time(s.plannedEnd),
                          labels[s.status],
                          s.status === "CONFIRMED"
                            ? hours(s.workedMinutes || 0)
                            : "",
                          s.status === "CONFIRMED"
                            ? (
                                payTotal(
                                  s.pay ||
                                    calculatePay(d, s, s.workedMinutes || 0),
                                ) / 100
                              ).toFixed(2)
                            : "",
                          s.note || "",
                        ]),
                    ];
                    download(
                      "\ufeff" +
                        lines
                          .map((row) =>
                            row
                              .map(
                                (v) =>
                                  '"' +
                                  String(v ?? "").replace(/"/g, '""') +
                                  '"',
                              )
                              .join(";"),
                          )
                          .join("\r\n"),
                      "calendar-" + month + ".csv",
                      "text/csv;charset=utf-8",
                    );
                  }}
                >
                  <ArrowDownToLine size={20} />
                  <span>
                    <b>Экспорт месяца в CSV</b>
                    <small>Таблица смен для Excel</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <p className="small muted">
                  Шрифты, добавленные вручную, хранятся только в этом браузере.
                  Для другого устройства загрузите их отдельно.
                </p>
              </section>
              <button
                className="setting-link install-card panel"
                onClick={() => setModal({ type: "install" })}
              >
                <Smartphone size={24} />
                <span>
                  <b>Установить календарь</b>
                  <small>Отдельная иконка · работа без интернета</small>
                </span>
                <ArrowUpRight size={18} />
              </button>
            </div>
          </div>
        )}
        <footer className="page-footer">
          <span>
            Рабочий календарь <span className="footer-dot">·</span> Время под
            контролем
          </span>
          <button onClick={() => setModal({ type: "help" })}>
            Как пользоваться
            <CircleHelp size={13} />
          </button>
        </footer>
      </main>
      <nav className="bottom-nav" aria-label="Мобильная навигация">
        {nav.map((n) => (
          <button
            className={tab === n.id ? "active" : ""}
            key={n.id}
            onClick={() => {
              setTab(n.id);
              window.scrollTo({ top: 0 });
            }}
          >
            <span>
              <n.icon size={22} />
            </span>
            <small>{n.title}</small>
          </button>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{toast}</span>
          <button aria-label="Скрыть" onClick={() => setToast("")}>
            <X size={15} />
          </button>
        </div>
      )}
      <input
        hidden
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          try {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 8 * 1024 * 1024)
              throw Error("Максимальный размер — 8 МБ");
            const imported = normalize(JSON.parse(await file.text()));
            if (store.online) await api("compute", { data: imported });
            setModal({ type: "import", data: imported });
          } catch (e: any) {
            notify(e.message);
          }
          e.target.value = "";
        }}
      />
      <input
        hidden
        ref={fontRef}
        type="file"
        accept=".ttf,.otf"
        onChange={async (e) => {
          try {
            const f = e.target.files?.[0];
            if (f) {
              await importFont(f);
              setFontList(await loadFonts());
              notify("Шрифт добавлен");
            }
          } catch (e: any) {
            notify(e.message);
          }
          e.target.value = "";
        }}
      />
      {modal && (
        <Modal
          title={
            (
              {
                shift: "Смена",
                confirm: "Отметить часы",
                note: "Заметка дня",
                schedule: "Настроить график",
                rate: "Почасовая ставка",
                payment: "Полученная выплата",
                accrual: "Начисление или удержание",
                rules: "Правила выплат",
                rule: "Правило выплаты",
                absence: "Отсутствие",
                account: "Личный аккаунт",
                fonts: "Шрифты календаря",
                install: "Календарь на вашем устройстве",
                import: "Восстановить календарь",
                month: "Выбрать месяц",
                search: "Поиск по календарю",
                holiday: "Тип дня",
                help: "Как пользоваться",
              } as Row
            )[modal.type] || "Календарь"
          }
          onClose={close}
        >
          {modal.type === "note" && (
            <Form onSubmit={(f) => saveNote(String(f.get("text") || ""))}>
              <p className="muted">
                {dateTitle(selected, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
              <Field label="Текст заметки">
                <textarea
                  name="text"
                  rows={5}
                  autoFocus
                  defaultValue={dayNote?.text || ""}
                  maxLength={10000}
                  placeholder="Что важно не забыть?"
                />
              </Field>
              <p className="muted small">
                Очистите текст и сохраните, чтобы удалить заметку.
              </p>
            </Form>
          )}
          {modal.type === "shift" && (
            <Form
              onSubmit={(f) => {
                const date = String(f.get("date")),
                  begin = date + "T" + f.get("start"),
                  end =
                    (String(f.get("end")) <= String(f.get("start"))
                      ? dateAdd(date, 1)
                      : date) +
                    "T" +
                    f.get("end"),
                  pause = Number(f.get("break")),
                  old = modal.shift;
                const next = {
                  ...old,
                  id: old?.id || id(),
                  date,
                  plannedStart: begin,
                  plannedEnd: end,
                  plannedBreakMinutes: pause,
                  kind: f.get("kind"),
                  origin: old?.origin || "MANUAL",
                  status: old?.status || "PLANNED",
                  userModified: true,
                  title: String(f.get("title") || ""),
                  note: String(f.get("note") || ""),
                  hourlyRateOverride: f.get("rate")
                    ? minor(String(f.get("rate")))
                    : null,
                  updatedAt: stamp(),
                };
                if (planned(next, d.web.timeZone) <= 0)
                  throw Error("Перерыв должен быть короче смены");
                if (
                  d.absences.some(
                    (a) => a.startDate <= date && a.endDate >= date,
                  )
                )
                  throw Error(
                    "На эту дату назначено отсутствие. Сначала измените его период.",
                  );
                mutate((x) => {
                  if (old && date !== old.date) {
                    replace(x.shifts, {
                      ...old,
                      status: "MOVED",
                      movedToDate: date,
                      userModified: true,
                    });
                    next.id = id();
                    next.origin = "MANUAL";
                    next.assignmentId = null;
                    next.movedFromShiftId = old.id;
                    next.movedFromDate = old.date;
                  }
                  replace(x.shifts, next);
                });
                setSelected(date);
                setMonth(date.slice(0, 7));
                close();
                notify("Смена сохранена");
              }}
            >
              <div className="form-grid">
                <Input
                  label="Дата"
                  name="date"
                  type="date"
                  required
                  defaultValue={modal.shift?.date || selected}
                />
                <Select
                  label="Тип смены"
                  name="kind"
                  defaultValue={modal.shift?.kind || "REGULAR"}
                >
                  <option value="REGULAR">Обычная</option>
                  <option value="EXTRA">Дополнительная</option>
                </Select>
                <Input
                  label="Начало"
                  name="start"
                  type="time"
                  required
                  defaultValue={time(modal.shift?.plannedStart) || "09:00"}
                />
                <Input
                  label="Окончание"
                  name="end"
                  type="time"
                  required
                  defaultValue={time(modal.shift?.plannedEnd) || "18:00"}
                />
                <Input
                  label="Перерыв, мин"
                  name="break"
                  type="number"
                  required
                  min="0"
                  max="1439"
                  defaultValue={modal.shift?.plannedBreakMinutes ?? 60}
                />
                <Input
                  label={"Своя ставка, " + currency + "/ч"}
                  name="rate"
                  inputMode="decimal"
                  defaultValue={
                    modal.shift?.hourlyRateOverride != null
                      ? modal.shift.hourlyRateOverride / 100
                      : ""
                  }
                  placeholder="По общей ставке"
                />
              </div>
              <Input
                label="Название (необязательно)"
                name="title"
                maxLength={100}
                defaultValue={modal.shift?.title || ""}
              />
              <Field label="Заметка к смене">
                <textarea
                  name="note"
                  rows={2}
                  maxLength={10000}
                  defaultValue={modal.shift?.note || ""}
                />
              </Field>
              <p className="small muted">
                Если окончание не позже начала, смена заканчивается на следующий
                день.
              </p>
              {modal.shift && (
                <div className="row danger-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      mutate((x) =>
                        replace(x.shifts, {
                          ...modal.shift,
                          status: "CANCELLED",
                          userModified: true,
                          updatedAt: stamp(),
                        }),
                      );
                      close();
                    }}
                  >
                    Отменить смену
                  </button>
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() =>
                      setModal({ type: "deleteShift", shift: modal.shift })
                    }
                  >
                    <Trash2 size={14} />
                    Удалить
                  </button>
                </div>
              )}
            </Form>
          )}
          {modal.type === "deleteShift" && (
            <>
              <p>
                Удалить смену {dateTitle(modal.shift.date)}? Если для неё были
                учтены часы, они тоже удалятся из сводки.
              </p>
              <button
                className="danger-button wide"
                onClick={() => {
                  mutate((x) =>
                    replace(x.shifts, {
                      ...modal.shift,
                      status: "DELETED",
                      userModified: true,
                      updatedAt: stamp(),
                    }),
                  );
                  close();
                  notify("Смена удалена");
                }}
              >
                Удалить смену
              </button>
            </>
          )}
          {modal.type === "confirm" && (
            <Form
              label="Отметить часы"
              onSubmit={async (f) => {
                const worked = Math.round(
                  Number(String(f.get("hours")).replace(",", ".")) * 60,
                );
                if (!Number.isFinite(worked) || worked < 0 || worked > 10080)
                  throw Error("Укажите от 0 до 168 часов");
                let shift = {
                  ...modal.shift,
                  workedMinutes: worked,
                  status: worked ? "CONFIRMED" : "MISSED",
                  confirmedAt: stamp(),
                  updatedAt: stamp(),
                  userModified: true,
                  pay: null,
                  actualStart: null,
                  actualEnd: null,
                };
                let pay = worked ? calculatePay(d, shift, worked) : null;
                if (store.online && worked) {
                  try {
                    const copy = structuredClone(d);
                    replace(copy.shifts, shift);
                    const result = await api("compute", {
                      data: copy,
                      month: shift.date.slice(0, 7),
                    });
                    pay =
                      result.shifts.find((s: Row) => s.id === shift.id)
                        ?.calculated ?? pay;
                  } catch (e: any) {
                    if (e.status === 422) throw e;
                  }
                }
                shift.pay = pay;
                mutate((x) => replace(x.shifts, shift));
                close();
                notify(
                  worked ? "Часы учтены" : "Смена отмечена как пропущенная",
                );
              }}
            >
              <div className="confirm-summary">
                <span>{dateTitle(modal.shift.date)}</span>
                <b>
                  {time(modal.shift.plannedStart)} —{" "}
                  {time(modal.shift.plannedEnd)}
                </b>
                <small>
                  По плану {hours(planned(modal.shift, d.web.timeZone))}{" "}
                  оплачиваемых часов
                </small>
              </div>
              <Input
                label="Фактически отработано, часов"
                name="hours"
                type="number"
                inputMode="decimal"
                min="0"
                max="168"
                step="any"
                required
                defaultValue={(
                  (modal.shift.workedMinutes ??
                    planned(modal.shift, d.web.timeZone)) / 60
                ).toFixed(2)}
                hint="С учётом неоплачиваемого перерыва. 0 — смена пропущена."
                autoFocus
              />
              <p className="muted small">
                Сумма сохраняется по ставке, действующей в день смены.
              </p>
              {modal.shift.status === "CONFIRMED" && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    mutate((x) =>
                      replace(x.shifts, {
                        ...modal.shift,
                        status: "PLANNED",
                        pay: null,
                        workedMinutes: null,
                        confirmedAt: null,
                        userModified: true,
                      }),
                    );
                    close();
                  }}
                >
                  Снять отметку часов
                </button>
              )}
            </Form>
          )}
          {modal.type === "schedule" && (
            <ScheduleForm
              data={d}
              assignment={modal.assignment}
              selected={selected}
              onSave={(pattern, start, end, name, rate) => {
                mutate((x) => {
                  applySchedule(x, pattern, start, end, name);
                  if (rate != null)
                    x.rates.push({
                      id: id(),
                      effectiveFrom: start,
                      hourlyRate: rate,
                      holidayBonusPercent: 0,
                      overtimeBonusPercent: 0,
                      extraShiftBonusPercent: 0,
                    });
                });
                setSelected(start);
                setMonth(start.slice(0, 7));
                close();
                notify("График применён к календарю");
              }}
            />
          )}
          {modal.type === "rate" && (
            <Form
              onSubmit={(f) => {
                const hourly = minor(String(f.get("amount")));
                if (hourly < 0)
                  throw Error("Ставка не может быть отрицательной");
                mutate((x) =>
                  replace(x.rates, {
                    ...modal.rate,
                    id: modal.rate?.id || id(),
                    effectiveFrom: f.get("date"),
                    hourlyRate: hourly,
                    holidayBonusPercent: Number(f.get("holiday")),
                    overtimeBonusPercent: Number(f.get("overtime")),
                    extraShiftBonusPercent: Number(f.get("extra")),
                  }),
                );
                close();
                notify("Ставка сохранена");
              }}
            >
              <Input
                label="Действует с даты"
                name="date"
                type="date"
                required
                defaultValue={modal.rate?.effectiveFrom || selected}
              />
              <Input
                label={"Ставка за час, " + currency}
                name="amount"
                inputMode="decimal"
                required
                defaultValue={
                  modal.rate?.hourlyRate != null
                    ? modal.rate.hourlyRate / 100
                    : ""
                }
                autoFocus
              />
              <div className="form-grid">
                <Input
                  label="Доплата в праздник, %"
                  name="holiday"
                  type="number"
                  min="0"
                  max="1000"
                  required
                  defaultValue={modal.rate?.holidayBonusPercent || 0}
                />
                <Input
                  label="За переработку, %"
                  name="overtime"
                  type="number"
                  min="0"
                  max="1000"
                  required
                  defaultValue={modal.rate?.overtimeBonusPercent || 0}
                />
                <Input
                  label="За доп. смену, %"
                  name="extra"
                  type="number"
                  min="0"
                  max="1000"
                  required
                  defaultValue={modal.rate?.extraShiftBonusPercent || 0}
                />
              </div>
              <p className="small muted">
                100% доплаты = двойная оплата. Уже подтверждённые смены не
                пересчитываются.
              </p>
              {modal.rate && (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() =>
                    setModal({ type: "deleteRate", rate: modal.rate })
                  }
                >
                  Удалить период ставки
                </button>
              )}
            </Form>
          )}
          {modal.type === "deleteRate" && (
            <>
              <p>
                Удалить ставку с {dateTitle(modal.rate.effectiveFrom)}? Будущие
                смены будут рассчитываться по предыдущей ставке.
              </p>
              <button
                className="danger-button wide"
                onClick={() => {
                  mutate((x) => {
                    x.rates = x.rates.filter((r) => r.id !== modal.rate.id);
                  });
                  close();
                }}
              >
                Удалить ставку
              </button>
            </>
          )}
          {modal.type === "payment" && (
            <Form
              onSubmit={(f) => {
                const amount = minor(String(f.get("amount")));
                if (amount < 0)
                  throw Error("Полученная сумма не может быть отрицательной");
                const old =
                  modal.payment ||
                  d.payments.find(
                    (p) => p.payoutKey && p.payoutKey === modal.payout?.key,
                  );
                mutate((x) =>
                  replace(x.payments, {
                    ...old,
                    id: old?.id || id(),
                    type: f.get("type"),
                    date: f.get("date"),
                    amount,
                    payoutKey: modal.payout?.key || old?.payoutKey || null,
                    expectedAmount:
                      old?.expectedAmount ?? modal.payout?.expected ?? null,
                    note: String(f.get("note") || ""),
                    createdAt: old?.createdAt || stamp(),
                    updatedAt: stamp(),
                  }),
                );
                close();
                notify("Полученная сумма сохранена");
              }}
            >
              {modal.payout && (
                <div className="confirm-summary">
                  <span>{modal.payout.title}</span>
                  <b>{money(modal.payout.expected, currency)}</b>
                  <small>
                    {modal.payout.estimate
                      ? "Оценка по запланированным сменам"
                      : "Ожидаемая сумма"}
                  </small>
                </div>
              )}
              <Input
                label={"Получено, " + currency}
                name="amount"
                inputMode="decimal"
                required
                defaultValue={
                  (modal.payment?.amount ?? modal.payout?.received) != null
                    ? (modal.payment?.amount ?? modal.payout.received) / 100
                    : ""
                }
                placeholder="0,00"
                autoFocus
              />
              <div className="form-grid">
                <Input
                  label="Дата получения"
                  name="date"
                  type="date"
                  required
                  defaultValue={
                    modal.payment?.date || modal.payout?.date || selected
                  }
                />
                <Select
                  label="Тип"
                  name="type"
                  defaultValue={
                    modal.payment?.type || modal.payout?.kind || "OTHER"
                  }
                >
                  {[
                    ["ADVANCE", "Аванс"],
                    ["SALARY", "Зарплата"],
                    ["VACATION_PAY", "Отпускные"],
                    ["SICK_PAY", "Больничные"],
                    ["BONUS", "Премия"],
                    ["OTHER", "Другая выплата"],
                  ].map(([v, t]) => (
                    <option value={v} key={v}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>
              <Input
                label="Комментарий"
                name="note"
                maxLength={1000}
                defaultValue={modal.payment?.note || ""}
              />
              {(modal.payment || modal.payout?.received != null) && (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => {
                    const old =
                      modal.payment ||
                      d.payments.find((p) => p.payoutKey === modal.payout?.key);
                    setModal({ type: "deletePayment", payment: old });
                  }}
                >
                  Удалить запись о получении
                </button>
              )}
            </Form>
          )}
          {modal.type === "deletePayment" && (
            <>
              <p>
                Удалить запись о полученной выплате? Начисления и часы
                сохранятся.
              </p>
              <button
                className="danger-button wide"
                onClick={() => {
                  mutate((x) => {
                    x.payments = x.payments.filter(
                      (p) => p.id !== modal.payment.id,
                    );
                  });
                  close();
                }}
              >
                Удалить запись
              </button>
            </>
          )}
          {modal.type === "accrual" && (
            <Form
              onSubmit={(f) => {
                const amount = minor(String(f.get("amount")));
                if (amount < 0) throw Error("Укажите положительную сумму");
                mutate((x) =>
                  replace(x.accruals, {
                    ...modal.accrual,
                    id: modal.accrual?.id || id(),
                    date: f.get("date"),
                    type: f.get("type"),
                    title: f.get("title"),
                    amount,
                    updatedAt: stamp(),
                  }),
                );
                close();
              }}
            >
              <Input
                label="Название"
                name="title"
                required
                maxLength={200}
                defaultValue={modal.accrual?.title || ""}
              />
              <div className="form-grid">
                <Select
                  label="Тип"
                  name="type"
                  defaultValue={modal.accrual?.type || "BONUS"}
                >
                  {[
                    ["BONUS", "Премия"],
                    ["ALLOWANCE", "Надбавка"],
                    ["COMPENSATION", "Компенсация"],
                    ["DEDUCTION", "Удержание"],
                    ["TAX", "Налог"],
                    ["OTHER", "Другое начисление"],
                  ].map(([v, t]) => (
                    <option value={v} key={v}>
                      {t}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Дата"
                  type="date"
                  name="date"
                  required
                  defaultValue={modal.accrual?.date || selected}
                />
              </div>
              <Input
                label={"Сумма, " + currency}
                name="amount"
                inputMode="decimal"
                required
                defaultValue={
                  modal.accrual?.amount != null
                    ? modal.accrual.amount / 100
                    : ""
                }
              />
              {modal.accrual && (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => {
                    mutate((x) => {
                      x.accruals = x.accruals.filter(
                        (a) => a.id !== modal.accrual.id,
                      );
                    });
                    close();
                  }}
                >
                  Удалить корректировку
                </button>
              )}
            </Form>
          )}
          {modal.type === "rules" && (
            <>
              <p className="muted">
                Выплаты рассчитываются за заданный период месяца. Дата может
                переноситься с выходного на рабочий день.
              </p>
              {d.payoutRules.map((rule) => (
                <button
                  className="setting-link"
                  key={rule.id}
                  onClick={() => setModal({ type: "rule", rule })}
                >
                  <Wallet size={19} />
                  <span>
                    <b>{rule.name}</b>
                    <small>
                      {rule.payDay} числа ·{" "}
                      {rule.payMonthOffset
                        ? "следующий месяц"
                        : "текущий месяц"}
                      {rule.enabled === false ? " · отключено" : ""}
                    </small>
                  </span>
                  <Pencil size={16} />
                </button>
              ))}
              <button
                className="secondary wide"
                onClick={() => setModal({ type: "rule" })}
              >
                <Plus size={16} />
                Добавить правило
              </button>
            </>
          )}
          {modal.type === "rule" && (
            <RuleForm
              rule={modal.rule}
              onSave={(rule) => {
                mutate((x) => replace(x.payoutRules, rule));
                setModal({ type: "rules" });
              }}
              onDelete={() => {
                mutate((x) => {
                  x.payoutRules = x.payoutRules.filter(
                    (r) => r.id !== modal.rule.id,
                  );
                });
                setModal({ type: "rules" });
              }}
            />
          )}
          {modal.type === "absence" && (
            <Form
              onSubmit={(f) => {
                const start = String(f.get("start")),
                  end = String(f.get("end"));
                if (end < start) throw Error("Окончание раньше начала");
                if (
                  d.absences.some(
                    (a) =>
                      a.id !== modal.absence?.id &&
                      a.startDate <= end &&
                      a.endDate >= start,
                  )
                )
                  throw Error("Этот период пересекается с другим отсутствием");
                const amount = f.get("amount")
                  ? minor(String(f.get("amount")))
                  : null;
                if (amount != null && amount < 0)
                  throw Error("Сумма не может быть отрицательной");
                const next = {
                  ...modal.absence,
                  id: modal.absence?.id || id(),
                  type: f.get("type"),
                  startDate: start,
                  endDate: end,
                  paid: f.get("type") !== "UNPAID",
                  manualAmount: amount,
                  paymentDate: f.get("paymentDate") || null,
                  note: f.get("note"),
                  updatedAt: stamp(),
                };
                mutate((x) => {
                  for (const s of x.shifts)
                    if (s.status === "COVERED" && s.absenceId === next.id) {
                      s.status = "PLANNED";
                      s.absenceId = null;
                    }
                  replace(x.absences, next);
                  for (const s of x.shifts)
                    if (
                      s.status === "PLANNED" &&
                      s.date >= start &&
                      s.date <= end
                    ) {
                      s.status = "COVERED";
                      s.absenceId = next.id;
                    }
                });
                close();
                notify("Период сохранён");
              }}
            >
              <Select
                label="Тип отсутствия"
                name="type"
                defaultValue={modal.absence?.type || "VACATION"}
              >
                {["VACATION", "SICK", "UNPAID", "OTHER"].map((t) => (
                  <option key={t} value={t}>
                    {labels[t]}
                  </option>
                ))}
              </Select>
              <div className="form-grid">
                <Input
                  label="С даты"
                  name="start"
                  type="date"
                  required
                  defaultValue={modal.absence?.startDate || selected}
                />
                <Input
                  label="По дату включительно"
                  name="end"
                  type="date"
                  required
                  defaultValue={modal.absence?.endDate || selected}
                />
                <Input
                  label={"Сумма оплаты, " + currency}
                  name="amount"
                  inputMode="decimal"
                  defaultValue={
                    modal.absence?.manualAmount != null
                      ? modal.absence.manualAmount / 100
                      : ""
                  }
                  placeholder="Не рассчитана"
                />
                <Input
                  label="Дата выплаты"
                  name="paymentDate"
                  type="date"
                  defaultValue={modal.absence?.paymentDate || ""}
                />
              </div>
              <Field label="Заметка">
                <textarea
                  name="note"
                  rows={2}
                  defaultValue={modal.absence?.note || ""}
                />
              </Field>
              <p className="muted small">
                Оплату отсутствия здесь вводят вручную. Сохранённые расчёты из
                Android учитываются; подтверждённые смены не скрываются.
              </p>
              {modal.absence && (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => {
                    mutate((x) => {
                      x.absences = x.absences.filter(
                        (a) => a.id !== modal.absence.id,
                      );
                      for (const s of x.shifts)
                        if (
                          s.status === "COVERED" &&
                          s.absenceId === modal.absence.id
                        ) {
                          s.status = "PLANNED";
                          s.absenceId = null;
                        }
                    });
                    close();
                  }}
                >
                  Удалить период и вернуть смены
                </button>
              )}
            </Form>
          )}
          {modal.type === "holiday" && (
            <Form
              onSubmit={(f) => {
                mutate((x) => {
                  x.holidays = x.holidays.filter((h) => h.date !== selected);
                  if (f.get("type") !== "AUTO")
                    x.holidays.push({
                      date: selected,
                      type: f.get("type"),
                      title: String(f.get("title") || ""),
                    });
                });
                close();
              }}
            >
              <p>{dateTitle(selected)}</p>
              <Select
                label="Тип дня"
                name="type"
                defaultValue={
                  d.holidays.find((h) => h.date === selected)?.type || "AUTO"
                }
              >
                <option value="AUTO">По производственному календарю</option>
                <option value="WORKDAY">Рабочий день</option>
                <option value="DAY_OFF">Выходной</option>
                <option value="HOLIDAY">Праздничный день с доплатой</option>
              </Select>
              <Input
                label="Название"
                name="title"
                defaultValue={
                  d.holidays.find((h) => h.date === selected)?.title || ""
                }
              />
            </Form>
          )}
          {modal.type === "account" &&
            (store.account && !store.needsLogin ? (
              <>
                <div className="account-summary">
                  <div className="avatar large">
                    {store.account.name[0].toUpperCase()}
                  </div>
                  <h3>{store.account.name}</h3>
                  <p>{store.status}</p>
                </div>
                <p className="muted">
                  Данные этого аккаунта доступны только после входа. На других
                  устройствах используйте тот же логин и пароль.
                </p>
                <button
                  className="primary wide"
                  onClick={async () => {
                    await store.sync();
                    notify("Синхронизация запущена");
                  }}
                >
                  <RefreshCw size={17} />
                  Синхронизировать
                </button>
                <button
                  className="secondary wide"
                  onClick={() => setModal({ type: "logout" })}
                >
                  <LogOut size={17} />
                  Выйти на этом устройстве
                </button>
              </>
            ) : (
              <AccountForm
                onSubmit={async (name, password, register) => {
                  await store.login(name, password, register);
                  close();
                  notify("Вы вошли в аккаунт");
                }}
              />
            ))}
          {modal.type === "logout" && (
            <>
              <p>
                Скачать резервную копию и выйти? Данные аккаунта останутся на
                сервере; этот браузер откроет пустой календарь.
              </p>
              {store.dirty && (
                <p className="form-error">
                  Есть изменения, ещё не отправленные на сервер. Перед выходом
                  они будут сохранены в скачанную копию.
                </p>
              )}
              <button
                className="primary wide"
                onClick={async () => {
                  try {
                    exportBackup(d);
                    await store.logout();
                    close();
                  } catch (e: any) {
                    notify(e.message);
                  }
                }}
              >
                Скачать копию и выйти
              </button>
            </>
          )}
          {modal.type === "fonts" && (
            <>
              <p className="muted">
                Названия показаны своим шрифтом. Импортируйте .ttf или .otf до 5
                МБ.
              </p>
              <div className="font-list">
                {[...builtins, ...fontList].map((f) => (
                  <div className="font-row" key={f.id}>
                    <button
                      style={{
                        fontFamily: f.bytes ? "UserFont" + f.id : f.family,
                      }}
                      onClick={() => {
                        mutate((x) => {
                          x.settings.calendar.font = f.bytes
                            ? "STANDARD"
                            : f.id;
                          x.settings.calendar.customFontId = f.bytes
                            ? f.id
                            : null;
                        });
                        if (f.englishOnly)
                          notify(
                            "Кириллица не поддерживается: календарь будет на английском.",
                          );
                      }}
                    >
                      {f.title}
                      <small>
                        {f.englishOnly ? "English" : "Кириллица"}
                        {chosenFont.id === f.id ? " · Выбран" : ""}
                      </small>
                    </button>
                    {f.bytes && (
                      <button
                        className="icon danger"
                        aria-label={"Удалить " + f.title}
                        onClick={async () => {
                          await (await database).delete("fonts", f.id);
                          setFontList(await loadFonts());
                          if (chosenFont.id === f.id)
                            mutate((x) => {
                              x.settings.calendar.font = "STANDARD";
                              x.settings.calendar.customFontId = null;
                            });
                        }}
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                className="secondary wide"
                onClick={() => fontRef.current?.click()}
              >
                <Plus size={16} />
                Добавить свой шрифт
              </button>
            </>
          )}
          {modal.type === "install" && (
            <>
              <div className="install-hero">
                <img src="/icons/icon-192.png" alt="Иконка календаря" />
                <div>
                  <h3>Рабочий календарь</h3>
                  <p>Отдельное окно и быстрый доступ</p>
                </div>
              </div>
              {installPrompt ? (
                <button
                  className="primary wide"
                  onClick={async () => {
                    await installPrompt.prompt();
                    setInstallPrompt(null);
                  }}
                >
                  Установить приложение
                </button>
              ) : null}
              <ol className="install-steps">
                <li>
                  <b>iPhone / iPad</b>
                  <p>
                    Откройте этот сайт в Safari. Нажмите «Поделиться» → «На
                    экран Домой» → «Добавить».
                  </p>
                </li>
                <li>
                  <b>Android</b>
                  <p>
                    Откройте меню браузера → «Установить приложение» или
                    «Добавить на главный экран».
                  </p>
                </li>
                <li>
                  <b>Компьютер</b>
                  <p>
                    В Chrome или Edge нажмите значок установки в адресной
                    строке.
                  </p>
                </li>
              </ol>
              <p className="muted small">
                После первого открытия календарь доступен без интернета. Для
                синхронизации и push нужна связь. На iPhone push работает в
                установленном приложении начиная с iOS 16.4.
              </p>
            </>
          )}
          {modal.type === "import" && (
            <>
              <p>
                В копии: {modal.data.shifts.length} смен,{" "}
                {modal.data.notes.length} заметок и {modal.data.payments.length}{" "}
                выплат. Она заменит текущий календарь.
              </p>
              <p className="muted">
                Перед восстановлением скачается копия текущих данных.
              </p>
              <button
                className="primary wide"
                onClick={() => {
                  exportBackup(d);
                  mutate((x) => {
                    for (const key of Object.keys(x)) delete x[key];
                    Object.assign(x, modal.data);
                  });
                  close();
                  notify("Календарь восстановлен");
                }}
              >
                Сохранить копию и восстановить
              </button>
            </>
          )}
          {modal.type === "month" && (
            <Form
              label="Открыть месяц"
              onSubmit={(f) => {
                const v = String(f.get("month"));
                setMonth(v);
                setSelected(v + "-01");
                close();
              }}
            >
              <Input
                label="Месяц и год"
                name="month"
                type="month"
                required
                defaultValue={month}
              />
            </Form>
          )}
          {modal.type === "search" && (
            <>
              <Input
                label="Дата, заметка или название"
                value={search}
                onChange={(e: any) => setSearch(e.target.value)}
                placeholder="Начните вводить…"
                autoFocus
              />
              <div className="search-results">
                {search.trim() &&
                  [
                    ...d.notes.map((n) => ({ date: n.date, text: n.text })),
                    ...visibleShifts.map((s) => ({
                      date: s.date,
                      text: [
                        s.title,
                        s.note,
                        stateLabel(s),
                        time(s.plannedStart),
                      ].join(" "),
                    })),
                  ]
                    .filter((x) =>
                      (x.date + " " + x.text)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .slice(0, 50)
                    .map((x, i) => (
                      <button
                        className="setting-link"
                        key={i}
                        onClick={() => {
                          selectDay(x.date);
                          setTab("calendar");
                          close();
                        }}
                      >
                        <span>
                          <b>
                            {dateTitle(x.date, {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}
                          </b>
                          <small>{x.text}</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
              </div>
            </>
          )}
          {modal.type === "help" && (
            <div className="help">
              <h3>От графика к зарплате</h3>
              <p>
                1. В «Графике» выберите цикл, часы и период. Либо нажмите дату и
                добавьте смену вручную.
              </p>
              <p>
                2. В «Финансах → Ставки» укажите оплату за час. Доплаты задаются
                дополнительно к базовой ставке.
              </p>
              <p>
                3. После смены выберите день и нажмите «Отметить». Сохранённая
                сумма не меняется вместе с будущими ставками.
              </p>
              <p>
                4. Нажмите карточку выплаты под выбранным днём или в «Финансах»,
                чтобы внести полученное.
              </p>
              <p>
                5. Нажмите заметку со значком, чтобы отредактировать её. Всё
                сохраняется на устройстве.
              </p>
              <h3>На всех устройствах</h3>
              <p>
                Создайте аккаунт в «Настройках», чтобы включить синхронизацию и
                серверные push-напоминания. Пароль хранится в виде защищённого
                хеша; восстановление через почту не подключено. Сохраните пароль
                и периодически скачивайте JSON-копию.
              </p>
              <p>
                Это веб-версия: системного будильника Android с гарантированным
                звонком здесь нет. Доставка push зависит от системы и разрешений
                браузера.
              </p>
            </div>
          )}
        </Modal>
      )}
      {store.conflict && (
        <Modal title="Выберите версию календаря" onClose={() => {}}>
          <p>
            На сервере и на этом устройстве есть разные данные. Перед выбором
            скачается копия данных устройства.
          </p>
          <div className="conflict-options">
            <button
              className="secondary wide"
              onClick={() => store.resolveConflict(false)}
            >
              <Cloud size={18} />
              Взять с сервера ({store.conflict.data?.shifts.length || 0} смен)
            </button>
            <button
              className="primary wide"
              onClick={() => store.resolveConflict(true)}
            >
              <Smartphone size={18} />
              Оставить данные устройства ({d.shifts.length} смен)
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function AccountForm({
  onSubmit,
}: {
  onSubmit: (name: string, password: string, register: boolean) => any;
}) {
  const [register, setRegister] = useState(false);
  return (
    <>
      <div className="segmented wide">
        <button
          className={!register ? "active" : ""}
          onClick={() => setRegister(false)}
        >
          Вход
        </button>
        <button
          className={register ? "active" : ""}
          onClick={() => setRegister(true)}
        >
          Создать аккаунт
        </button>
      </div>
      <p className="muted">
        {register
          ? "Ваш календарь на телефоне и компьютере. Без почты и лишних полей."
          : "Введите логин и пароль вашего календаря."}
      </p>
      <Form
        label={register ? "Создать аккаунт" : "Войти"}
        onSubmit={(f) =>
          onSubmit(String(f.get("name")), String(f.get("password")), register)
        }
      >
        <Input
          label="Логин"
          name="name"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          pattern="[a-zA-Z0-9_.\-]{3,48}"
          minLength={3}
          maxLength={48}
          hint="Латинские буквы, цифры, точка, дефис или _"
        />
        <Input
          label="Пароль"
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          minLength={10}
          maxLength={128}
          hint={
            register
              ? "Минимум 10 символов. Сохраните пароль — сброс через почту не подключён."
              : ""
          }
        />
      </Form>
    </>
  );
}
function ScheduleForm({
  data,
  selected,
  assignment,
  onSave,
}: {
  data: Backup;
  selected: string;
  assignment?: Row;
  onSave: (
    pattern: Row,
    start: string,
    end: string,
    name: string,
    rate: number | null,
  ) => void;
}) {
  const [preset, setPreset] = useState("2x2"),
    [begin, setBegin] = useState("09:00"),
    [endTime, setEndTime] = useState("21:00"),
    [pause, setPause] = useState(60),
    [start, setStart] = useState(selected),
    [end, setEnd] = useState(dateAdd(selected, 90)),
    [custom, setCustom] = useState("РРВВ"),
    [skip, setSkip] = useState(false),
    [preview, setPreview] = useState<Row[]>([]),
    [error, setError] = useState("");
  function pattern() {
    let p = makePattern(preset, start, begin, endTime, pause, skip);
    if (preset === "custom") {
      if (!/^[РВрв01]{1,60}$/.test(custom))
        throw Error("Цикл: от 1 до 60 символов Р (рабочий) и В (выходной)");
      const spec = makePattern("2x2", start, begin, endTime, pause).days[0];
      p = {
        type: "cycle",
        anchorDate: start,
        days: [...custom.toUpperCase()].map((c) =>
          c === "Р" || c === "1" ? spec : null,
        ),
        skipHolidays: skip,
      };
    }
    return p;
  }
  useEffect(() => {
    try {
      const p = assignment?.pattern || pattern();
      const shifts = generate(data, p, start, end, 1);
      setPreview(shifts);
      setError("");
    } catch (e: any) {
      setError(e.message);
      setPreview([]);
    }
  }, [preset, begin, endTime, pause, start, end, custom, skip]);
  return (
    <Form
      label="Применить график"
      onSubmit={(f) => {
        if (error) throw Error(error);
        const p = assignment?.pattern || pattern(),
          rate = f.get("rate") ? minor(String(f.get("rate"))) : null;
        if (rate != null && rate < 0)
          throw Error("Ставка не может быть отрицательной");
        onSave(
          p,
          start,
          end,
          assignment?.templateName || String(f.get("name")),
          rate,
        );
      }}
    >
      {!assignment && (
        <>
          <div className="preset-grid">
            {[
              ["5x2", "5 / 2", "По будням"],
              ["2x2", "2 / 2", "Два через два"],
              ["3x3", "3 / 3", "Три через три"],
              ["1x3", "1 / 3", "Сутки через трое"],
              ["1x2", "1 / 2", "Сутки через двое"],
              ["day-night", "Д / Н / 48", "День, ночь, отдых"],
              ["custom", "Свой цикл", "Рабочие и выходные"],
            ].map(([key, title, sub]) => (
              <button
                key={key}
                type="button"
                className={preset === key ? "active" : ""}
                onClick={() => {setPreset(key);setSkip(key === "5x2");}}
              >
                <b>{title}</b>
                <small>{sub}</small>
              </button>
            ))}
          </div>
          {preset === "custom" && (
            <Input
              label="Цикл дней (Р — рабочий, В — выходной)"
              value={custom}
              onChange={(e: any) => setCustom(e.target.value)}
              placeholder="РРВВ"
            />
          )}
          <Input
            label="Название графика"
            name="name"
            required
            maxLength={100}
            defaultValue="Мой график"
          />
          <div className="form-grid">
            <Input
              label="Начало смены"
              type="time"
              required
              value={begin}
              onChange={(e: any) => setBegin(e.target.value)}
            />
            <Input
              label="Окончание смены"
              type="time"
              required
              value={endTime}
              onChange={(e: any) => setEndTime(e.target.value)}
            />
            <Input
              label="Перерыв, минут"
              type="number"
              min="0"
              max="1439"
              required
              value={pause}
              onChange={(e: any) => setPause(Number(e.target.value))}
            />
          </div>
          {["1x3", "1x2", "day-night"].includes(preset) && (
            <p className="muted small">
              Суточные смены — 24 часа; дневная и ночная — по 12 часов. Начало
              ночной через 12 часов от дневной.
            </p>
          )}
        </>
      )}
      {assignment && (
        <p className="muted">
          Применение сохранённого графика «{assignment.templateName}» с новой
          даты.
        </p>
      )}
      <div className="form-grid">
        <Input
          label="С даты (начало цикла)"
          type="date"
          required
          value={start}
          onChange={(e: any) => setStart(e.target.value)}
        />
        <Input
          label="По дату включительно"
          type="date"
          required
          value={end}
          onChange={(e: any) => setEnd(e.target.value)}
        />
        {!data.rates.length && (
          <Input
            label={"Ставка за час, " + data.settings.currency}
            name="rate"
            inputMode="decimal"
            placeholder="Можно добавить позже"
          />
        )}
      </div>
      {!assignment && (
        <Toggle title="Пропускать праздники" value={skip} onChange={setSkip} />
      )}
      <div className="preview-summary">
        <CalendarDays size={19} />
        <span>
          {error ||
            `Будет создано ${preview.length} смен · ${hours(preview.reduce((n, s) => n + planned(s, data.web.timeZone), 0))} ч`}
        </span>
      </div>
      <p className="muted small">
        Учтённые, отменённые, удалённые и изменённые вручную дни сохраняются.
        Периоды отсутствия пропускаются.
      </p>
    </Form>
  );
}
function RuleForm({
  rule,
  onSave,
  onDelete,
}: {
  rule?: Row;
  onSave: (rule: Row) => void;
  onDelete: () => void;
}) {
  const [mode, setMode] = useState(rule?.amountMode || "PERCENT_OF_PERIOD");
  return (
    <Form
      onSubmit={(f) => {
        const next = {
          ...rule,
          id: rule?.id || id(),
          name: f.get("name"),
          kind: f.get("kind"),
          payDay: Number(f.get("day")),
          payMonthOffset: Number(f.get("offset")),
          periodStartDay: Number(f.get("start")),
          periodEndDay: Number(f.get("end")),
          amountMode: mode,
          fixedAmount: mode === "FIXED" ? minor(String(f.get("fixed"))) : 0,
          percent: Number(f.get("percent") || 100),
          formula: String(f.get("formula") || ""),
          weekendShift: f.get("weekend"),
          notify: true,
          notifyDaysBefore: Number(f.get("before")),
          sortOrder: rule?.sortOrder || 0,
          enabled: f.get("enabled") === "on",
        };
        if (next.periodStartDay > next.periodEndDay)
          throw Error("Начало периода позже окончания");
        if (next.fixedAmount < 0) throw Error("Укажите положительную сумму");
        onSave(next);
      }}
    >
      <Input
        label="Название"
        name="name"
        required
        maxLength={100}
        defaultValue={rule?.name || ""}
      />
      <div className="form-grid">
        <Select label="Тип" name="kind" defaultValue={rule?.kind || "ADVANCE"}>
          <option value="ADVANCE">Аванс</option>
          <option value="SALARY">Зарплата</option>
          <option value="OTHER">Другая выплата</option>
        </Select>
        <Input
          label="День выплаты"
          name="day"
          type="number"
          min="1"
          max="31"
          required
          defaultValue={rule?.payDay || 25}
        />
        <Select
          label="Месяц выплаты"
          name="offset"
          defaultValue={rule?.payMonthOffset || 0}
        >
          <option value="0">Текущий</option>
          <option value="1">Следующий</option>
          <option value="2">Через месяц</option>
        </Select>
        <Select
          label="Если выходной"
          name="weekend"
          defaultValue={rule?.weekendShift || "BEFORE"}
        >
          <option value="BEFORE">Раньше, в рабочий день</option>
          <option value="AFTER">Позже, в рабочий день</option>
          <option value="NONE">Не переносить</option>
        </Select>
        <Input
          label="Период с числа"
          name="start"
          type="number"
          min="1"
          max="31"
          required
          defaultValue={rule?.periodStartDay || 1}
        />
        <Input
          label="По число"
          name="end"
          type="number"
          min="1"
          max="31"
          required
          defaultValue={rule?.periodEndDay || 15}
        />
      </div>
      <Select
        label="Расчёт суммы"
        value={mode}
        onChange={(e: any) => setMode(e.target.value)}
      >
        <option value="PERCENT_OF_PERIOD">Процент заработка за период</option>
        <option value="FIXED">Фиксированная сумма</option>
        <option value="MONTH_REMAINDER">Остаток заработка месяца</option>
        <option value="FORMULA">Формула</option>
      </Select>
      {mode === "FIXED" && (
        <Input
          label="Фиксированная сумма"
          name="fixed"
          inputMode="decimal"
          required
          defaultValue={(rule?.fixedAmount || 0) / 100}
        />
      )}
      {mode === "PERCENT_OF_PERIOD" && (
        <Input
          label="Процент заработка"
          name="percent"
          type="number"
          min="0"
          max="1000"
          defaultValue={rule?.percent ?? 100}
          required
        />
      )}
      {mode === "FORMULA" && (
        <Input
          label="Формула"
          name="formula"
          required
          defaultValue={rule?.formula || "ЗАРАБОТОК * 40%"}
          hint="ЗАРАБОТОК, ЧАСЫ, СМЕНЫ, ПЛАН, ПЛАН_ЧАСЫ, СТАВКА, МЕСЯЦ, ВЫПЛАЧЕНО. MIN, MAX, ROUND; аргументы через ;"
        />
      )}
      <Input
        label="Напомнить за дней"
        name="before"
        type="number"
        min="0"
        max="30"
        required
        defaultValue={rule?.notifyDaysBefore ?? 1}
      />
      <label className="checkbox-row">
        <input
          name="enabled"
          type="checkbox"
          defaultChecked={rule?.enabled !== false}
        />
        Правило включено
      </label>
      {rule && (
        <button type="button" className="text-button danger" onClick={onDelete}>
          Удалить правило
        </button>
      )}
    </Form>
  );
}
