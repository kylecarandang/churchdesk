import type { FinancialTransaction } from '../types/database';

export const INCOME_CATEGORIES = [
  'Tithes',
  'General Offerings',
  'Special Offerings',
  'Missions & Outreach',
  'Building Fund',
  'Donations',
  'Other Income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Utilities & Internet',
  'Pastoral & Staff Support',
  'Ministry & Worship',
  'Facility & Maintenance',
  'Benevolence & Outreach',
  'Office & Supplies',
  'Events & Gatherings',
  'Other Expenses',
] as const;

export const ALL_BUDGET_CATEGORIES = [...EXPENSE_CATEGORIES] as const;

export interface CategoryTotal {
  category: string;
  total: number;
  count: number;
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  netActivity: number;
  incomeCount: number;
  expenseCount: number;
  incomeByCategory: CategoryTotal[];
  expenseByCategory: CategoryTotal[];
}

export interface MonthlyBreakdownRow {
  month: number;
  monthLabel: string;
  income: number;
  expenses: number;
  netActivity: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function calculateFinancialSummary(
  transactions: Pick<FinancialTransaction, 'transaction_type' | 'category' | 'amount'>[]
): FinancialSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  const incomeMap = new Map<string, { total: number; count: number }>();
  const expenseMap = new Map<string, { total: number; count: number }>();

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    if (tx.transaction_type === 'income') {
      totalIncome += amount;
      incomeCount += 1;
      const existing = incomeMap.get(tx.category) ?? { total: 0, count: 0 };
      incomeMap.set(tx.category, {
        total: existing.total + amount,
        count: existing.count + 1,
      });
    } else {
      totalExpenses += amount;
      expenseCount += 1;
      const existing = expenseMap.get(tx.category) ?? { total: 0, count: 0 };
      expenseMap.set(tx.category, {
        total: existing.total + amount,
        count: existing.count + 1,
      });
    }
  }

  const sortMap = (map: Map<string, { total: number; count: number }>): CategoryTotal[] =>
    Array.from(map.entries())
      .map(([category, val]) => ({
        category,
        total: Math.round(val.total * 100) / 100,
        count: val.count,
      }))
      .sort((a, b) => b.total - a.total);

  const roundedIncome = Math.round(totalIncome * 100) / 100;
  const roundedExpenses = Math.round(totalExpenses * 100) / 100;

  return {
    totalIncome: roundedIncome,
    totalExpenses: roundedExpenses,
    netActivity: Math.round((roundedIncome - roundedExpenses) * 100) / 100,
    incomeCount,
    expenseCount,
    incomeByCategory: sortMap(incomeMap),
    expenseByCategory: sortMap(expenseMap),
  };
}

export function calculateMonthlyYearlyBreakdown(
  transactions: Pick<FinancialTransaction, 'transaction_type' | 'amount' | 'transaction_date'>[],
  year: number
): MonthlyBreakdownRow[] {
  const rows: MonthlyBreakdownRow[] = MONTH_NAMES.map((monthLabel, idx) => ({
    month: idx + 1,
    monthLabel,
    income: 0,
    expenses: 0,
    netActivity: 0,
  }));

  for (const tx of transactions) {
    const match = /^(\d{4})-(\d{2})-/.exec(tx.transaction_date);
    if (!match) continue;
    const txYear = Number(match[1]);
    const txMonth = Number(match[2]);
    if (txYear !== year || txMonth < 1 || txMonth > 12) continue;

    const amount = Number(tx.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const row = rows[txMonth - 1];
    if (tx.transaction_type === 'income') {
      row.income += amount;
    } else {
      row.expenses += amount;
    }
  }

  for (const row of rows) {
    row.income = Math.round(row.income * 100) / 100;
    row.expenses = Math.round(row.expenses * 100) / 100;
    row.netActivity = Math.round((row.income - row.expenses) * 100) / 100;
  }

  return rows;
}
