import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  calculatePay,
  summary,
  makePattern,
  generate,
  applySchedule,
  minor,
  formula,
  payouts,
  planned,
  Row,
} from "./model";
const engine = process.env.TEST_ENGINE_URL;
async function jvm(data: Row, extra: Row = {}) {
  const r = await fetch(engine!, {
    method: "POST",
    body: JSON.stringify({ data, ...extra }),
  });
  const value = await r.json();
  assert.equal(r.status, 200, JSON.stringify(value));
  return value;
}
function fixture() {
  const data = blank();
  data.web.timeZone = "Europe/Moscow";
  data.rates = [
    {
      id: 1,
      effectiveFrom: "2025-01-01",
      hourlyRate: 33333,
      holidayBonusPercent: 100,
      overtimeBonusPercent: 50,
      extraShiftBonusPercent: 25,
    },
  ];
  data.shifts = generate(
    data,
    makePattern("2x2", "2026-01-01", "09:00", "21:00", 60),
    "2026-01-01",
    "2026-01-31",
    1,
  );
  data.shifts.forEach((s, i) => {
    s.id = i + 1;
    if (i < 5) {
      s.status = i === 4 ? "MISSED" : "CONFIRMED";
      s.workedMinutes = i === 4 ? 0 : 660 + (i % 2) * 30;
      s.pay = calculatePay(data, s, s.workedMinutes);
    }
  });
  data.accruals = [
    {
      id: 1,
      date: "2026-01-12",
      type: "BONUS",
      title: "Премия",
      amount: 12345,
    },
    {
      id: 2,
      date: "2026-01-15",
      type: "DEDUCTION",
      title: "Удержание",
      amount: 3000,
    },
  ];
  return data;
}
test("money uses exact kopecks, accepts comma and rejects fractional kopecks", () => {
  assert.equal(minor("1 234,56"), 123456);
  assert.equal(minor("-0,01"), -1);
  assert.throws(() => minor("1.234"));
  assert.throws(() => minor("Infinity"));
});
test("formula parser has no evaluation and matches Kotlin banker rounding", () => {
  assert.equal(
    formula("MIN(ЧАСЫ * СТАВКА; 1000) + 10%", { ЧАСЫ: 8, СТАВКА: 300 }),
    1000.1,
  );
  assert.equal(formula("ROUND(2.5)+ROUND(3.5)", {}), 6);
  assert.throws(() => formula("globalThis.process.exit()", {}));
  assert.throws(() => formula("1 / 0", {}));
});
test("schedule respects anchor, manual changes, confirmed shifts and template tombstones", () => {
  const d = fixture(),
    old = d.shifts[0];
  old.status = "CONFIRMED";
  d.shifts[5].status = "DELETED";
  const deleted = d.shifts[5].date;
  applySchedule(
    d,
    makePattern("5x2", "2026-01-01", "08:00", "17:00", 60),
    "2026-01-01",
    "2026-01-31",
    "Будни",
  );
  assert.equal(d.shifts.find((s) => s.id === old.id)?.status, "CONFIRMED");
  assert.equal(d.shifts.filter((s) => s.date === deleted).length, 1);
  assert.equal(d.shifts.find((s) => s.date === deleted)?.status, "DELETED");
  assert.equal(
    new Set(d.shifts.filter((s) => s.origin === "TEMPLATE").map((s) => s.date))
      .size,
    d.shifts.filter((s) => s.origin === "TEMPLATE").length,
  );
});
test(
  "JVM and offline calculations agree: holidays, overtime, snapshot, missed, forecast, accruals",
  { skip: !engine },
  async () => {
    const d = fixture();
    const actual = await jvm(d, { month: "2026-01", now: "2026-01-20T12:00" });
    assert.deepEqual(summary(d, "2026-01-01", "2026-01-31"), actual.summary);
    for (const s of d.shifts)
      assert.deepEqual(
        calculatePay(d, s, s.workedMinutes ?? planned(s, d.web.timeZone)),
        actual.shifts.find((x: Row) => x.id === s.id).calculated,
      );
    const a = payouts(d, "2026-01"),
      b = actual.payouts;
    assert.deepEqual(
      a.map((p) => [p.key, p.date, p.expected, p.received]),
      b.map((p: Row) => [p.key, p.date, p.expected, p.received]),
    );
  },
);
test(
  "JVM schedule generation and browser agree for every preset and negative anchor offset",
  { skip: !engine },
  async () => {
    for (const preset of ["5x2", "2x2", "3x3", "1x2", "1x3", "day-night"]) {
      const d = fixture(),
        pattern = makePattern(preset, "2026-01-10", "09:00", "21:00", 60, true);
      const actual = await jvm(d, {
        action: "generate",
        pattern,
        start: "2026-01-01",
        end: "2026-02-28",
      });
      const offline = generate(d, pattern, "2026-01-01", "2026-02-28", 1);
      assert.deepEqual(
        offline.map((s) => [
          s.date,
          s.plannedStart.slice(0, 16),
          s.plannedEnd.slice(0, 16),
          s.plannedBreakMinutes,
        ]),
        actual.map((s: Row) => [
          s.date,
          s.plannedStart.slice(0, 16),
          s.plannedEnd.slice(0, 16),
          s.plannedBreakMinutes,
        ]),
        preset,
      );
    }
  },
);
test(
  "overnight holiday and DST shift pay match original domain",
  { skip: !engine },
  async () => {
    for (const [zone, date] of [
      ["Europe/Moscow", "2026-01-01"],
      ["Europe/Berlin", "2026-03-28"],
      ["Europe/Berlin", "2026-10-24"],
    ]) {
      const d = fixture();
      d.web.timeZone = zone;
      d.shifts = generate(
        d,
        makePattern("2x2", date, "21:00", "09:00", 30),
        date,
        date,
        1,
      );
      const actual = await jvm(d, { month: date.slice(0, 7) });
      const s = d.shifts[0];
      assert.deepEqual(
        calculatePay(d, s, planned(s, zone)),
        actual.shifts[0].calculated,
      );
    }
  },
);
test(
  "formula payout includes pending hours, receipt affects salary remainder, missing rates stay unknown",
  { skip: !engine },
  async () => {
    const d = fixture();
    d.payoutRules[0].amountMode = "FORMULA";
    d.payoutRules[0].formula = "ЧАСЫ * СТАВКА * 40% + СМЕНЫ";
    for (const received of [null, 99999]) {
      d.payments =
        received == null
          ? []
          : [
              {
                id: 1,
                type: "ADVANCE",
                date: "2026-01-23",
                payoutKey: "payout:1:2026-01",
                amount: received,
              },
            ];
      for (const month of ["2026-01", "2026-02"]) {
        const actual = await jvm(d, { month });
        assert.deepEqual(
          payouts(d, month).map((p) => [p.key, p.date, p.expected, p.received]),
          actual.payouts.map((p: Row) => [
            p.key,
            p.date,
            p.expected,
            p.received,
          ]),
        );
      }
    }
    d.rates = [];
    d.shifts.forEach((s) => (s.pay = null));
    const actual = await jvm(d, { month: "2026-01" });
    assert.deepEqual(
      payouts(d, "2026-01").map((p) => p.expected),
      actual.payouts.map((p: Row) => p.expected),
    );
  },
);
