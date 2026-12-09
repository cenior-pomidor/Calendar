import { Temporal } from "@js-temporal/polyfill";
import holidayData from "./holidays.json";
export type Row = Record<string, any>;
export interface Backup extends Row {
  format: string;
  version: number;
  settings: Row;
  shifts: Row[];
  rates: Row[];
  notes: Row[];
  payoutRules: Row[];
  payments: Row[];
  accruals: Row[];
  absences: Row[];
  templates: Row[];
  assignments: Row[];
  holidays: Row[];
  web: Row;
}
export const today = () => Temporal.Now.plainDateISO().toString();
export const dateAdd = (date: string, days: number) =>
  Temporal.PlainDate.from(date).add({ days }).toString();
export const monthAdd = (month: string, n: number) =>
  Temporal.PlainYearMonth.from(month).add({ months: n }).toString();
let lastId = 0;
export const id = () =>
  (lastId = Math.max(
    Date.now() * 1000 + Math.floor(Math.random() * 100),
    lastId + 1,
  ));
export const stamp = () => new Date().toISOString().slice(0, 19);
export const active = (s: Row) =>
  ["PLANNED", "CONFIRMED", "MISSED"].includes(s.status || "PLANNED");
export const monthDays = (month: string) =>
  Temporal.PlainYearMonth.from(month).daysInMonth;
export const money = (kopecks: number | null | undefined, currency = "₽") =>
  kopecks == null
    ? "—"
    : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(
        kopecks / 100,
      ) +
      " " +
      currency;
export const hours = (minutes: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(
    minutes / 60,
  );
export function minor(input: string): number {
  const clean = input.replace(/[\s₽]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(clean))
    throw Error("Введите сумму с точностью до копейки");
  const negative = clean.startsWith("-"),
    [whole, fraction = ""] = clean.replace("-", "").split(".");
  const result = Number(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0")));
  if (!Number.isSafeInteger(result)) throw Error("Слишком большая сумма");
  return negative ? -result : result;
}
export function rounded(n: number, d: number) {
  const a = BigInt(Math.trunc(n)),
    b = BigInt(Math.trunc(d));
  if (!b) throw Error("Деление на ноль");
  const abs = (x: bigint) => (x < 0n ? -x : x);
  const q = abs(a) / abs(b) + ((abs(a) % abs(b)) * 2n >= abs(b) ? 1n : 0n);
  return Number(a < 0n !== b < 0n ? -q : q);
}
export function blank(): Backup {
  return {
    format: "workcalendar-backup",
    version: 1,
    appVersion: "web-1.0",
    createdAt: stamp(),
    settings: {
      theme: "DARK",
      currency: "₽",
      russianHolidays: true,
      calendar: {
        firstDayOfWeek: "MONDAY",
        font: "STANDARD",
        showShiftTimes: true,
        showWorkedHours: true,
        showHolidays: true,
        showMonthSummary: true,
      },
      notifications: {
        shiftEnd: true,
        shiftEndDelayMinutes: 0,
        unconfirmedReminder: true,
        unconfirmedReminderMinute: 1200,
        payouts: true,
        payoutMinute: 600,
      },
      schedule: { keepUserChanges: true },
    },
    shifts: [],
    rates: [],
    notes: [],
    payments: [],
    accruals: [],
    absences: [],
    templates: [],
    assignments: [],
    holidays: [],
    payoutRules: [
      {
        id: 1,
        name: "Аванс",
        kind: "ADVANCE",
        payDay: 25,
        payMonthOffset: 0,
        periodStartDay: 1,
        periodEndDay: 15,
        amountMode: "PERCENT_OF_PERIOD",
        percent: 100,
        sortOrder: 0,
        weekendShift: "BEFORE",
      },
      {
        id: 2,
        name: "Зарплата",
        kind: "SALARY",
        payDay: 10,
        payMonthOffset: 1,
        periodStartDay: 1,
        periodEndDay: 31,
        amountMode: "MONTH_REMAINDER",
        sortOrder: 1,
        weekendShift: "BEFORE",
      },
    ],
    web: {
      timeZone:
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow",
    },
  };
}
export function normalize(value: any): Backup {
  if (value?.format !== "workcalendar-backup" || value.version !== 1)
    throw Error("Выберите JSON-копию рабочего календаря");
  const b = blank(),
    data = {
      ...b,
      ...value,
      settings: {
        ...b.settings,
        ...value.settings,
        calendar: { ...b.settings.calendar, ...value.settings?.calendar },
        notifications: {
          ...b.settings.notifications,
          ...value.settings?.notifications,
        },
      },
      web: { ...b.web, ...value.web },
    };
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
    if (!Array.isArray(data[key])) throw Error("Неверные данные: " + key);
  for (const s of data.shifts) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(s.date) ||
      !s.plannedStart ||
      !s.plannedEnd ||
      s.plannedEnd < s.plannedStart
    )
      throw Error("Некорректная смена");
    Temporal.PlainDate.from(s.date);
    Temporal.PlainDateTime.from(s.plannedStart);
    Temporal.PlainDateTime.from(s.plannedEnd);
  }
  Temporal.Now.zonedDateTimeISO(data.web.timeZone);
  return data;
}
export function holiday(date: string, data: Backup) {
  const override = data.holidays.find((x) => x.date === date);
  const weekend = Temporal.PlainDate.from(date).dayOfWeek >= 6;
  if (override)
    return {
      off: override.type !== "WORKDAY",
      holiday: override.type === "HOLIDAY",
      title: override.title,
    };
  const known = (holidayData as Record<string, Row>)[date];
  return data.settings.russianHolidays !== false && known
    ? known
    : { off: weekend, holiday: false, title: "" };
}
export function minutesBetween(start: string, end: string, zone: string) {
  return (
    Number(
      Temporal.PlainDateTime.from(end).toZonedDateTime(zone).epochMilliseconds -
        Temporal.PlainDateTime.from(start).toZonedDateTime(zone)
          .epochMilliseconds,
    ) / 60000
  );
}
export const planned = (s: Row, zone: string) =>
  Math.max(
    0,
    minutesBetween(s.plannedStart, s.plannedEnd, zone) -
      (s.plannedBreakMinutes || 0),
  );
export const payTotal = (p: Row | null | undefined) =>
  p
    ? (p.base || 0) +
      (p.holidayBonus || 0) +
      (p.overtimeBonus || 0) +
      (p.extraShiftBonus || 0)
    : 0;
export function calculatePay(
  data: Backup,
  shift: Row,
  worked: number,
): Row | null {
  const rate = data.rates
    .filter((r) => r.effectiveFrom <= shift.date)
    .sort(
      (a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || a.id - b.id,
    )
    .at(-1);
  const hourly = shift.hourlyRateOverride ?? rate?.hourlyRate;
  if (hourly == null) return null;
  const zone = data.web.timeZone;
  worked = Math.max(0, worked);
  const start = shift.actualStart || shift.plannedStart;
  const end =
    shift.actualStart && shift.actualEnd && shift.actualEnd > shift.actualStart
      ? shift.actualEnd
      : Temporal.PlainDateTime.from(start)
          .add({
            minutes:
              worked +
              (shift.actualBreakMinutes ?? shift.plannedBreakMinutes ?? 0),
          })
          .toString();
  let holidayMinutes = 0;
  for (
    let day = start.slice(0, 10);
    day <= end.slice(0, 10);
    day = dateAdd(day, 1)
  )
    if (holiday(day, data).holiday) {
      const a = start > day + "T00:00" ? start : day + "T00:00",
        b = end < dateAdd(day, 1) + "T00:00" ? end : dateAdd(day, 1) + "T00:00";
      if (b > a) holidayMinutes += minutesBetween(a, b, zone);
    }
  holidayMinutes = Math.min(worked, holidayMinutes);
  const overtimeMinutes =
    shift.kind === "EXTRA" ? 0 : Math.max(0, worked - planned(shift, zone));
  const holidayPercent = rate?.holidayBonusPercent || 0,
    overtimePercent = rate?.overtimeBonusPercent || 0,
    extraShiftPercent =
      shift.kind === "EXTRA" ? rate?.extraShiftBonusPercent || 0 : 0;
  return {
    hourlyRate: hourly,
    paidMinutes: worked,
    holidayMinutes,
    overtimeMinutes,
    holidayPercent,
    overtimePercent,
    extraShiftPercent,
    base: rounded(worked * hourly, 60),
    holidayBonus: rounded(holidayMinutes * hourly * holidayPercent, 6000),
    overtimeBonus: rounded(overtimeMinutes * hourly * overtimePercent, 6000),
    extraShiftBonus: rounded(worked * hourly * extraShiftPercent, 6000),
  };
}
export function summary(data: Backup, start: string, end: string) {
  const shifts = data.shifts.filter(
    (s) => s.date >= start && s.date <= end && active(s),
  );
  let workedMinutes = 0,
    plannedMinutes = 0,
    confirmedEarnings = 0,
    forecastEarnings: number | null = 0,
    plannedEarnings: number | null = 0,
    workedShifts = 0;
  for (const s of shifts) {
    const p = planned(s, data.web.timeZone),
      estimate = calculatePay(data, s, p);
    plannedMinutes += p;
    plannedEarnings =
      plannedEarnings == null || !estimate
        ? null
        : plannedEarnings + payTotal(estimate);
    if (s.status === "CONFIRMED") {
      workedShifts++;
      workedMinutes += s.workedMinutes || 0;
      const actual = s.pay || calculatePay(data, s, s.workedMinutes || 0);
      confirmedEarnings += payTotal(actual);
      forecastEarnings =
        forecastEarnings == null || !actual
          ? null
          : forecastEarnings + payTotal(actual);
    } else if (s.status !== "MISSED")
      forecastEarnings =
        forecastEarnings == null || !estimate
          ? null
          : forecastEarnings + payTotal(estimate);
  }
  let bonuses = 0,
    deductions = 0,
    absencePay = 0;
  for (const a of data.accruals.filter((a) => a.date >= start && a.date <= end))
    if (["DEDUCTION", "TAX"].includes(a.type)) deductions += a.amount;
    else bonuses += a.amount;
  for (const a of data.absences) {
    const lo = a.startDate > start ? a.startDate : start,
      hi = a.endDate < end ? a.endDate : end;
    if (lo > hi || a.paid === false) continue;
    const days = Temporal.PlainDate.from(lo).until(hi).days + 1,
      totalDays =
        Temporal.PlainDate.from(a.startDate).until(a.endDate).days + 1;
    absencePay += rounded(
      (a.manualAmount ?? a.calculation?.total ?? 0) * days,
      totalDays,
    );
  }
  return {
    plannedMinutes,
    workedMinutes,
    confirmedEarnings,
    forecastEarnings,
    plannedEarnings,
    workedShifts,
    scheduledShifts: shifts.length,
    bonuses,
    deductions,
    grossAccrued: confirmedEarnings + bonuses - deductions + absencePay,
  };
}
const aliases: Record<string, string> = {
  EARNED: "ЗАРАБОТОК",
  HOURS: "ЧАСЫ",
  SHIFTS: "СМЕНЫ",
  PLANNED: "ПЛАН",
  PLANNED_HOURS: "ПЛАН_ЧАСЫ",
  RATE: "СТАВКА",
  MONTH: "МЕСЯЦ",
  PAID: "ВЫПЛАЧЕНО",
};
export function formula(
  expression: string,
  vars: Record<string, number>,
): number {
  const source = expression.replace(/×/g, "*").replace(/−/g, "-");
  const tokens =
    source.match(/\d+(?:[.,]\d+)?|[\p{L}_][\p{L}\p{N}_]*|[+*/()%;;-]/gu) || [];
  if (tokens.join("") !== source.replace(/\s/g, ""))
    throw Error("Недопустимый символ в формуле");
  let at = 0;
  const peek = () => tokens[at],
    consume = (t: string) => {
      if (peek() !== t) throw Error("Ожидалось «" + t + "»");
      at++;
    };
  function atom(): number {
    let v: number;
    if (peek() === "+" || peek() === "-") {
      const sign = tokens[at++];
      return (sign === "-" ? -1 : 1) * atom();
    }
    if (peek() === "(") {
      at++;
      v = expr();
      consume(")");
    } else if (/^\d/.test(peek() || "")) {
      v = Number(tokens[at++].replace(",", "."));
    } else {
      const word = (tokens[at++] || "").toUpperCase();
      if (peek() === "(") {
        at++;
        const args = [expr()];
        while (peek() === ";") {
          at++;
          args.push(expr());
        }
        consume(")");
        if (word === "MIN") v = Math.min(...args);
        else if (word === "MAX") v = Math.max(...args);
        else if (word === "ROUND") {
          const factor = 10 ** (args[1] || 0),
            n = args[0] * factor,
            lo = Math.floor(n);
          v =
            (n - lo === 0.5 ? (lo % 2 === 0 ? lo : lo + 1) : Math.round(n)) /
            factor;
        } else throw Error("Неизвестная функция");
      } else {
        const key = aliases[word] || word;
        if (!(key in vars))
          throw Error("Неизвестная переменная «" + word + "»");
        v = vars[key];
      }
    }
    while (peek() === "%") {
      at++;
      v /= 100;
    }
    return v;
  }
  function term(): number {
    let v = atom();
    while (peek() === "*" || peek() === "/") {
      const op = tokens[at++],
        b = atom();
      v = op === "*" ? v * b : v / b;
    }
    return v;
  }
  function expr(): number {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = tokens[at++],
        b = term();
      v = op === "+" ? v + b : v - b;
    }
    return v;
  }
  const value = expr();
  if (at !== tokens.length || !Number.isFinite(value))
    throw Error("Проверьте формулу и деление на ноль");
  return value;
}
export function payouts(data: Backup, month: string): Row[] {
  const result: Row[] = [];
  for (const offset of [-2, -1, 0, 1, 2]) {
    const period = monthAdd(month, offset),
      len = monthDays(period),
      all = summary(data, period + "-01", period + "-" + len);
    const rules = data.payoutRules
      .filter((r) => r.enabled !== false)
      .sort(
        (a, b) =>
          (({ FIXED: 0, PERCENT_OF_PERIOD: 0, FORMULA: 1, MONTH_REMAINDER: 2 })[
            a.amountMode as string
          ] ?? 0) -
            ({ FIXED: 0, PERCENT_OF_PERIOD: 0, FORMULA: 1, MONTH_REMAINDER: 2 }[
              b.amountMode as string
            ] ?? 0) ||
          (a.sortOrder || 0) - (b.sortOrder || 0) ||
          a.id - b.id,
      );
    let paid = 0,
      unknownOther = false;
    for (const rule of rules) {
      const payMonth = monthAdd(period, rule.payMonthOffset || 0);
      let date =
        payMonth +
        "-" +
        String(Math.min(rule.payDay, monthDays(payMonth))).padStart(2, "0");
      if (rule.weekendShift !== "NONE") {
        let attempts = 0;
        while (holiday(date, data).off && attempts++ < 366)
          date = dateAdd(date, rule.weekendShift === "AFTER" ? 1 : -1);
      }
      const key = "payout:" + rule.id + ":" + period,
        payment = data.payments.find((p) => p.payoutKey === key);
      const sum = summary(
        data,
        period +
          "-" +
          String(Math.min(rule.periodStartDay || 1, len)).padStart(2, "0"),
        period +
          "-" +
          String(Math.min(rule.periodEndDay || 31, len)).padStart(2, "0"),
      );
      const rate =
        data.rates
          .filter(
            (r) =>
              r.effectiveFrom <=
              period +
                "-" +
                String(Math.min(rule.periodEndDay || 31, len)).padStart(2, "0"),
          )
          .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
          .at(-1)?.hourlyRate || 0;
      const inPeriod = data.shifts.filter(
        (s) =>
          active(s) &&
          s.date >=
            period +
              "-" +
              String(Math.min(rule.periodStartDay || 1, len)).padStart(
                2,
                "0",
              ) &&
          s.date <=
            period +
              "-" +
              String(Math.min(rule.periodEndDay || 31, len)).padStart(2, "0"),
      );
      const periodMissing = inPeriod.some(
        (s) => !calculatePay(data, s, planned(s, data.web.timeZone)),
      );
      const monthMissing = data.shifts.some(
        (s) =>
          active(s) &&
          s.date.startsWith(period) &&
          !calculatePay(data, s, planned(s, data.web.timeZone)),
      );
      let expected: number | null;
      try {
        if (rule.amountMode === "FIXED") expected = rule.fixedAmount || 0;
        else if (
          (rule.amountMode === "MONTH_REMAINDER" &&
            (monthMissing || unknownOther)) ||
          (rule.amountMode !== "MONTH_REMAINDER" && periodMissing)
        )
          expected = null;
        else if (rule.amountMode === "MONTH_REMAINDER")
          expected =
            all.forecastEarnings == null
              ? null
              : Math.max(
                  0,
                  all.forecastEarnings + all.bonuses - all.deductions - paid,
                );
        else if (rule.amountMode === "FORMULA")
          expected = Math.max(
            0,
            Math.round(
              formula(rule.formula, {
                ЗАРАБОТОК:
                  ((sum.forecastEarnings || 0) + sum.bonuses - sum.deductions) /
                  100,
                ЧАСЫ:
                  (sum.workedMinutes +
                    inPeriod
                      .filter((s) => s.status === "PLANNED")
                      .reduce((n, s) => n + planned(s, data.web.timeZone), 0)) /
                  60,
                СМЕНЫ:
                  sum.workedShifts +
                  inPeriod.filter((s) => s.status === "PLANNED").length,
                ПЛАН: (sum.plannedEarnings || 0) / 100,
                ПЛАН_ЧАСЫ: sum.plannedMinutes / 60,
                СТАВКА: rate / 100,
                МЕСЯЦ:
                  ((all.forecastEarnings || 0) + all.bonuses - all.deductions) /
                  100,
                ВЫПЛАЧЕНО: paid / 100,
              }) * 100,
            ),
          );
        else
          expected =
            sum.forecastEarnings == null
              ? null
              : rounded(
                  (sum.forecastEarnings + sum.bonuses - sum.deductions) *
                    (rule.percent ?? 100),
                  100,
                );
      } catch {
        expected = null;
      }
      if (payment?.amount == null && expected == null) unknownOther = true;
      paid += payment?.amount ?? expected ?? 0;
      if (date.startsWith(month))
        result.push({
          key,
          date,
          title:
            rule.name +
            " за " +
            new Intl.DateTimeFormat("ru", { month: "long" }).format(
              new Date(period + "-02T12:00:00"),
            ),
          kind: rule.kind,
          expected,
          received: payment?.amount ?? null,
          estimate:
            rule.amountMode === "FIXED"
              ? false
              : inPeriod.some((s) => s.status === "PLANNED"),
        });
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}
export function makePattern(
  preset: string,
  anchor: string,
  start: string,
  end: string,
  pause: number,
  skipHolidays = false,
): Row {
  const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const duration = (minute(end) - minute(start) + 1440) % 1440 || 1440;
  const spec = {
    startMinute: minute(start),
    durationMinutes: duration,
    breakMinutes: pause,
    title: "",
  };
  if (pause >= Math.min(duration, preset === "day-night" ? 720 : 1440))
    throw Error("Перерыв должен быть короче смены");
  if (preset === "5x2")
    return {
      type: "weekly",
      days: Object.fromEntries(
        ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].map((d) => [
          d,
          spec,
        ]),
      ),
      skipHolidays,
    };
  const map: Record<string, (Row | null)[]> = {
    "2x2": [spec, spec, null, null],
    "3x3": [spec, spec, spec, null, null, null],
    "1x3": [{ ...spec, durationMinutes: 1440 }, null, null, null],
    "1x2": [{ ...spec, durationMinutes: 1440 }, null, null],
    "day-night": [
      { ...spec, durationMinutes: 720, title: "День" },
      {
        ...spec,
        startMinute: (spec.startMinute + 720) % 1440,
        durationMinutes: 720,
        title: "Ночь",
      },
      null,
      null,
    ],
  };
  return {
    type: "cycle",
    days: map[preset] || [spec, null],
    anchorDate: anchor,
    skipHolidays,
  };
}
export function generate(
  data: Backup,
  pattern: Row,
  start: string,
  end: string,
  assignmentId: number,
): Row[] {
  const output: Row[] = [];
  if (Temporal.PlainDate.from(start).until(end).days > 3660)
    throw Error("Максимальный период — 10 лет");
  for (let day = start; day <= end; day = dateAdd(day, 1)) {
    const d = Temporal.PlainDate.from(day),
      keys = [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY",
        "SUNDAY",
      ];
    const index =
      pattern.type === "cycle"
        ? ((Temporal.PlainDate.from(pattern.anchorDate).until(day).days %
            pattern.days.length) +
            pattern.days.length) %
          pattern.days.length
        : 0;
    const spec =
      pattern.type === "weekly"
        ? pattern.days[keys[d.dayOfWeek - 1]]
        : pattern.days[index];
    if (
      !spec ||
      (pattern.skipHolidays &&
        holiday(day, data).off &&
        holiday(day, data).title)
    )
      continue;
    const begin = d.toPlainDateTime({
      hour: Math.floor(spec.startMinute / 60),
      minute: spec.startMinute % 60,
    });
    output.push({
      id: id(),
      date: day,
      plannedStart: begin.toString(),
      plannedEnd: begin.add({ minutes: spec.durationMinutes }).toString(),
      plannedBreakMinutes: spec.breakMinutes || 0,
      kind: "REGULAR",
      status: "PLANNED",
      origin: "TEMPLATE",
      userModified: false,
      assignmentId,
      title: spec.title || "",
    });
  }
  return output;
}
export function applySchedule(
  data: Backup,
  pattern: Row,
  start: string,
  end: string,
  name: string,
) {
  if (end < start) throw Error("Дата окончания раньше начала");
  const assignmentId = id(),
    keep = data.settings.schedule?.keepUserChanges !== false;
  const generated = generate(data, pattern, start, end, assignmentId);
  const existing = data.shifts.filter((s) => s.date >= start && s.date <= end);
  const protectedDays = new Set(
    existing
      .filter(
        (s) =>
          s.status !== "PLANNED" ||
          s.origin !== "TEMPLATE" ||
          (keep && s.userModified),
      )
      .map((s) => s.date),
  );
  data.shifts = data.shifts.filter(
    (s) => s.date < start || s.date > end || protectedDays.has(s.date),
  );
  data.shifts.push(
    ...generated.filter(
      (s) =>
        !protectedDays.has(s.date) &&
        !data.absences.some(
          (a) => s.date >= a.startDate && s.date <= a.endDate,
        ),
    ),
  );
  data.assignments = data.assignments.flatMap((a) => {
    if ((a.endDate && a.endDate < start) || a.startDate > end) return [a];
    const parts = [];
    if (a.startDate < start) parts.push({ ...a, endDate: dateAdd(start, -1) });
    if (!a.endDate || a.endDate > end)
      parts.push({ ...a, id: id(), startDate: dateAdd(end, 1) });
    return parts;
  });
  data.assignments.push({
    id: assignmentId,
    templateName: name,
    pattern,
    startDate: start,
    endDate: end,
    createdAt: stamp(),
  });
  data.templates.push({ id: assignmentId, name, pattern, archived: false });
}
