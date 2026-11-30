import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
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
  const cacheKey = `fin_period_${params.churchId}_${params.startDate}_${params.endDate}_${params.transactionType ?? 'all'}`;

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<FinancialTransaction[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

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
    const list = (data ?? []) as FinancialTransaction[];
    await writeCache(cacheKey, '', params.churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<FinancialTransaction[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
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
  const clean = sanitizeSearchTerm(params.search ?? '');
  const category = params.category ?? 'all';
  const cacheKey = `fin_page_${params.churchId}_${params.transactionType}_${params.startDate}_${params.endDate}_${params.page}_${category}_${clean}`;

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<PaginatedResult<FinancialTransaction>>(cacheKey);
      if (cached?.data) return cached.data;
    }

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

    if (category !== 'all') {
      query = query.eq('category', category);
    }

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
    const result = {
      items: (data ?? []) as FinancialTransaction[],
      totalCount: count ?? 0,
    };
    await writeCache(cacheKey, '', params.churchId, result);
    return result;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<PaginatedResult<FinancialTransaction>>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createTransaction(
  churchId: string,
  userId: string,
  input: TransactionInput
): Promise<FinancialTransaction> {
  const payload = {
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
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('financial_transactions')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return data as FinancialTransaction;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'transaction_create',
        label: `${payload.transaction_type === 'income' ? 'Record income' : 'Add expense'}: ${payload.description}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as FinancialTransaction;
    }
    throw error;
  }
}

export async function updateTransaction(
  id: string,
  userId: string,
  input: TransactionInput,
  churchId = ''
): Promise<FinancialTransaction> {
  const fields = {
    transaction_type: input.transaction_type,
    category: input.category,
    amount: input.amount,
    transaction_date: input.transaction_date,
    description: input.description.trim(),
    reference_number: input.reference_number?.trim() || null,
    department_name: input.department_name?.trim() || null,
    receipt_document_id: input.receipt_document_id || null,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('financial_transactions')
      .update(fields)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as FinancialTransaction;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'transaction_update',
        label: `Update ${fields.transaction_type}: ${fields.description}`,
        payload: { id, ...fields },
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id,
        church_id: churchId,
        ...fields,
        created_by: userId,
        created_at: nowIso,
        updated_at: nowIso,
      }) as FinancialTransaction;
    }
    throw error;
  }
}

export async function deleteTransaction(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('financial_transactions').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'transaction_delete',
        label: `Delete transaction: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}

export async function fetchBudgets(churchId: string, year: number): Promise<Budget[]> {
  const cacheKey = `budgets_${churchId}_${year}`;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<Budget[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const { data, error } = await sb
      .from('budgets')
      .select('*')
      .eq('church_id', churchId)
      .eq('period_year', year)
      .order('period_month', { ascending: true, nullsFirst: true })
      .order('category', { ascending: true });

    if (error) throw error;
    const list = (data ?? []) as Budget[];
    await writeCache(cacheKey, '', churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<Budget[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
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
  const payload = {
    church_id: churchId,
    category: input.category,
    period_year: input.period_year,
    period_month: input.period_month,
    allocated_amount: input.allocated_amount,
    notes: input.notes?.trim() || null,
    updated_by: userId,
    ...(input.id ? {} : { created_by: userId }),
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    if (input.id) {
      const { data, error } = await sb
        .from('budgets')
        .update(payload)
        .eq('id', input.id)
        .select('*')
        .single();
      if (error) throw error;
      return data as Budget;
    }

    const { data, error } = await sb.from('budgets').insert(payload).select('*').single();
    if (error) throw error;
    return data as Budget;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'budget_save',
        label: `${input.id ? 'Update' : 'Add'} budget: ${input.category}`,
        payload: input.id ? { id: input.id, ...payload } : payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: input.id ?? `offline-${Date.now()}`,
        ...payload,
        created_by: userId,
        created_at: nowIso,
        updated_at: nowIso,
      }) as Budget;
    }
    throw error;
  }
}

export async function deleteBudget(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('budgets').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'budget_delete',
        label: `Delete budget: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}
