export interface EarningsPayment {
  id: string;
  userName: string;
  planName: string;
  amount: number;
  status: string;
  transactionId: string;
  paymentNumber: string;
  createdAt: string;
}

export interface MonthlyEarning {
  key: string;
  label: string;
  amount: number;
}

const monthKey = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, "0")}`;

export function getEarningsSummary(payments: EarningsPayment[], now = new Date()) {
  const approved = payments.filter((payment) => payment.status === "approved");
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const thisMonth = approved.filter((payment) => {
    const createdAt = new Date(payment.createdAt).getTime();
    return Number.isFinite(createdAt) && createdAt >= monthStart && createdAt < nextMonthStart;
  });

  return {
    totalRevenue: approved.reduce((sum, payment) => sum + payment.amount, 0),
    thisMonthRevenue: thisMonth.reduce((sum, payment) => sum + payment.amount, 0),
    approvedPayments: approved.length,
    allPayments: payments.length,
  };
}

export function getMonthlyEarnings(payments: EarningsPayment[], now = new Date(), monthCount = 6): MonthlyEarning[] {
  const totalMonths = Number.isSafeInteger(monthCount) ? Math.min(Math.max(monthCount, 1), 24) : 6;
  const monthly = new Map<string, number>();
  for (const payment of payments) {
    if (payment.status !== "approved") continue;
    const createdAt = new Date(payment.createdAt);
    if (!Number.isFinite(createdAt.getTime())) continue;
    const key = monthKey(createdAt.getFullYear(), createdAt.getMonth());
    monthly.set(key, (monthly.get(key) ?? 0) + payment.amount);
  }

  return Array.from({ length: totalMonths }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - totalMonths + index + 1, 1);
    const key = monthKey(date.getFullYear(), date.getMonth());
    return {
      key,
      label: new Intl.DateTimeFormat("bn-BD", { month: "long" }).format(date),
      amount: monthly.get(key) ?? 0,
    };
  });
}

export function buildEarningsCsv(payments: EarningsPayment[], monthly: MonthlyEarning[], generatedAt: Date, activeSubscribers = 0) {
  const summary = getEarningsSummary(payments, generatedAt);
  const safeCell = (value: string | number) => {
    const text = String(value);
    const protectedText = /^[\s]*[=+@\-\t\r]/.test(text) ? `'${text}` : text;
    return `"${protectedText.replace(/"/g, '""')}"`;
  };
  const rows: Array<Array<string | number>> = [
    ["আর্নিংস রিপোর্ট"],
    ["প্রস্তুতের সময়", generatedAt.toLocaleString("bn-BD")],
    [],
    ["সারসংক্ষেপ"],
    ["মোট আয় (৳)", summary.totalRevenue],
    ["এই মাসে (৳)", summary.thisMonthRevenue],
    ["সক্রিয় প্রিমিয়াম সদস্য", activeSubscribers],
    ["অ্যাপ্রুভড পেমেন্ট", summary.approvedPayments],
    ["সকল পেমেন্ট রেকর্ড", summary.allPayments],
    [],
    ["মাসিক আয় (শুধু অ্যাপ্রুভড পেমেন্ট)"],
    ["মাস", "পরিমাণ (৳)"],
    ...monthly.map(({ label, amount }) => [label, amount]),
    [],
    ["পেমেন্ট রেকর্ড"],
    ["ইউজার", "প্ল্যান", "পরিমাণ (৳)", "অবস্থা", "পেমেন্ট নম্বর", "TrxID", "তারিখ"],
    ...payments.map((payment) => [
      payment.userName,
      payment.planName,
      payment.amount,
      payment.status,
      payment.paymentNumber,
      payment.transactionId,
      new Date(payment.createdAt).toLocaleString("bn-BD"),
    ]),
  ];

  return `\uFEFF${rows.map((row) => row.map(safeCell).join(",")).join("\r\n")}`;
}