import { describe, expect, it } from "vitest";
import { buildEarningsCsv, getEarningsSummary, getMonthlyEarnings, type EarningsPayment } from "./earnings-report";

const payment = (id: string, amount: number, status: string, createdAt: string): EarningsPayment => ({
  id, userName: "রাহুল, \"ইসলাম\"", planName: "মাসিক", amount, status, transactionId: `trx-${id}`, paymentNumber: "01700000000", createdAt,
});

describe("admin earnings report data", () => {
  it("counts only approved payments as earned revenue", () => {
    const rows = [
      payment("paid", 299, "approved", "2026-03-20T12:00:00.000Z"),
      payment("pending", 499, "pending", "2026-03-21T12:00:00.000Z"),
      payment("rejected", 799, "rejected", "2026-03-22T12:00:00.000Z"),
    ];
    expect(getEarningsSummary(rows, new Date("2026-03-23T12:00:00.000Z"))).toEqual({
      totalRevenue: 299, thisMonthRevenue: 299, approvedPayments: 1, allPayments: 3,
    });
  });

  it("includes approved earnings only in the current six-month chart", () => {
    const rows = [
      payment("older", 1000, "approved", "2025-10-15T12:00:00.000Z"),
      payment("visible", 2500, "approved", "2025-11-15T12:00:00.000Z"),
      payment("pending", 3000, "pending", "2025-11-18T12:00:00.000Z"),
    ];
    const monthly = getMonthlyEarnings(rows, new Date("2026-04-02T12:00:00.000Z"));
    expect(monthly.map(({ key, amount }) => [key, amount])).toEqual([
      ["2025-11", 2500], ["2025-12", 0], ["2026-01", 0],
      ["2026-02", 0], ["2026-03", 0], ["2026-04", 0],
    ]);
  });

  it("exports all payment rows and escapes CSV quotes", () => {
    const csv = buildEarningsCsv([payment("paid", 299, "approved", "2026-03-20T12:00:00.000Z")], [], new Date("2026-03-23T12:00:00.000Z"), 3);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"রাহুল, ""ইসলাম"""');
    expect(csv).toContain('"trx-paid"');
    expect(csv).toContain('"সক্রিয় প্রিমিয়াম সদস্য","3"');
  });

  it("prevents spreadsheet formulas from running in exported customer text", () => {
    const unsafe = { ...payment("formula", 100, "pending", "2026-03-20T12:00:00.000Z"), userName: "=HYPERLINK(\"https://example.invalid\")" };
    const csv = buildEarningsCsv([unsafe], [], new Date("2026-03-23T12:00:00.000Z"));
    expect(csv).toContain("'=HYPERLINK");
  });
});