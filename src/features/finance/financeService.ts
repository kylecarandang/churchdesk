import { getSupabase } from '../../lib/supabase';
import { sanitizeSearchTerm } from '../../lib/utils';
import type {
  Budget,
  FinancialTransaction,
  PaginatedResult,
  TransactionType,
} from '../../types/database';

export const TRANSACTIONS_PAGE_SIZE = 15;

export interface TransactionInput {
  transaction_type: TransactionType;
  category: string;
  amount: number;
  transaction_date: string;
  description: string;
  reference_number: string | null;
  department_name: string | null;
  receipt_document_id: string | null;
}

export async function fetchTransactionsForPeriod(params: {
  churchId: string;
  startDate: string;
  endDate: string;
  transactionType?: TransactionType;
}): Promise<FinancialTransaction[]> {
  const sb = getSupabase();
  let query = sb
    .from('financial_transactions')
    .select(
      '*, receipt_document:documents(id, title, file_name, storage_path, bucket_name)'
    )
    .eq('church_id', params.churchId)
    .gte('transaction_date', params.startDate)
    .lte('transaction_date', params.endDate);

  if (params.transactionType) {
    query = query.eq('transaction_type', params.transactionType);
  }

  const { data, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) throw error;
  return (data ?? []) as FinancialTransaction[];
}

export async function fetchTransactionsPaginated(params: {
  churchId: string;
  transactionType: TransactionType;
  startDate: string;
  endDate: string;
  page: number;
  pageSize?: number;
  search?: string;
  category?: string;
}): Promise<PaginatedResult<FinancialTransaction>> {
  const sb = getSupabase();
  const pageSize = params.pageSize ?? TRANSACTIONS_PAGE_SIZE;
  const from = (params.page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = sb
    .from('financial_transactions')
    .select(
      '*, receipt_document:documents(id, title, file_name, storage_path, bucket_name)',
      { count: 'exact' }
    )
    .eq('church_id', params.churchId)
    .eq('transaction_type', params.transactionType)
    .gte('transaction_date', params.startDate)
    .lte('transaction_date', params.endDate);

  if (params.category && params.category !== 'all') {
    query = query.eq('category', params.category);
  }

  const clean = sanitizeSearchTerm(params.search ?? '');
  if (clean) {
    query = query.or(
      `description.ilike.%${clean}%,reference_number.ilike.%${clean}%,category.ilike.%${clean}%,department_name.ilike.%${clean}%`
    );
  }

  const { data, count, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return {
    items: (data ?? []) as FinancialTransaction[],
    totalCount: count ?? 0,
  };
}

export async function createTransaction(
  churchId: string,
  userId: string,
  input: TransactionInput
): Promise<FinancialTransaction> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('financial_transactions')
    .insert({
      church_id: churchId,
      transaction_type: input.transaction_type,
      category: input.category,
      amount: input.amount,
      transaction_date: input.transaction_date,
      description: input.description.trim(),
      reference_number: input.reference_number?.trim() || null,
      department_name: input.department_name?.trim() || null,
      receipt_document_id: input.receipt_document_id || null,
      created_by: userId,
      updated_by: userId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as FinancialTransaction;
}

export async function updateTransaction(
  id: string,
  userId: string,
  input: TransactionInput
): Promise<FinancialTransaction> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('financial_transactions')
    .update({
      transaction_type: input.transaction_type,
      category: input.category,
      amount: input.amount,
      transaction_date: input.transaction_date,
      description: input.description.trim(),
      reference_number: input.reference_number?.trim() || null,
      department_name: input.department_name?.trim() || null,
      receipt_document_id: input.receipt_document_id || null,
      updated_by: userId,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as FinancialTransaction;
}

export async function deleteTransaction(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('financial_transactions').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchBudgets(churchId: string, year: number): Promise<Budget[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('budgets')
    .select('*')
    .eq('church_id', churchId)
    .eq('period_year', year)
    .order('period_month', { ascending: true, nullsFirst: true })
    .order('category', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Budget[];
}

export async function saveBudget(
  churchId: string,
  userId: string,
  input: {
    id?: string;
    category: string;
    period_year: number;
    period_month: number | null;
    allocated_amount: number;
    notes: string | null;
  }
): Promise<Budget> {
  const sb = getSupabase();
  if (input.id) {
    const { data, error } = await sb
      .from('budgets')
      .update({
        category: input.category,
        period_year: input.period_year,
        period_month: input.period_month,
        allocated_amount: input.allocated_amount,
        notes: input.notes?.trim() || null,
        updated_by: userId,
      })
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw error;
    return data as Budget;
  }

  const { data, error } = await sb
    .from('budgets')
    .insert({
      church_id: churchId,
      category: input.category,
      period_year: input.period_year,
      period_month: input.period_month,
      allocated_amount: input.allocated_amount,
      notes: input.notes?.trim() || null,
      created_by: userId,
      updated_by: userId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Budget;
}

export async function deleteBudget(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('budgets').delete().eq('id', id);
  if (error) throw error;
}
