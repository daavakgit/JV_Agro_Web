'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export interface BatchSummaryItem {
  id: string;
  batchNumber: string;
  farmerName: string;
  purchaseDate: string;
  initialQuantity: number;
  currentQuantity: number;
  quantityUnit: string;
  processingStatus: string;
  warehouseLocation?: string | null;
  isCompleted?: boolean;
  isArchived?: boolean;
  purchaseCount?: number;
  workLogsCount?: number;
  processingCostTotal?: number;
  salesCount?: number;
  salesQuantityTotal?: number;
  salesRevenueTotal?: number;
  directExpensesTotal?: number;
  notes?: string | null;
}

interface BatchContextValue {
  batches: BatchSummaryItem[];
  selectedBatchId: string;
  selectedBatch: BatchSummaryItem | null;
  loadingBatches: boolean;
  batchVersion: number;
  selectBatch: (batchId: string) => void;
  refreshBatches: () => Promise<void>;
  createBatch: (payload: {
    batchName?: string;
    warehouseLocation?: string;
    notes?: string;
  }) => Promise<BatchSummaryItem>;
  deleteBatch: (batchId: string, force?: boolean) => Promise<void>;
}

const STORAGE_KEY = 'jv_agro_active_batch_id';

const BatchContext = createContext<BatchContextValue | undefined>(undefined);

export function BatchProvider({ children }: { children: React.ReactNode }) {
  const { user, isWorker } = useAuth();
  const [batches, setBatches] = useState<BatchSummaryItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [loadingBatches, setLoadingBatches] = useState<boolean>(false);
  const [batchVersion, setBatchVersion] = useState<number>(0);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY) || '';
      if (saved) setSelectedBatchId(saved);
    } catch {
      // ignore storage access issues
    }
  }, []);

  const selectBatch = useCallback((batchId: string) => {
    const clean = batchId || '';
    setSelectedBatchId(clean);
    setBatchVersion((v) => v + 1);
    try {
      if (clean) sessionStorage.setItem(STORAGE_KEY, clean);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage access issues
    }
  }, []);

  const refreshBatches = useCallback(async () => {
    if (!user || isWorker) {
      setBatches([]);
      return;
    }
    setLoadingBatches(true);
    try {
      const res = await api.get('/inventory');
      const list: BatchSummaryItem[] = res.data?.data || [];
      setBatches(list);
      setSelectedBatchId((prev) => {
        if (!prev) return '';
        const stillExists = list.some((b) => b.id === prev);
        if (!stillExists) {
          try {
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore
          }
          return '';
        }
        return prev;
      });
    } catch {
      // keep existing batch state on transient fetch failures
    } finally {
      setLoadingBatches(false);
    }
  }, [user, isWorker]);

  useEffect(() => {
    if (user && !isWorker) {
      refreshBatches();
    } else {
      setBatches([]);
    }
  }, [user, isWorker, refreshBatches]);

  const createBatch = useCallback(
    async (payload: { batchName?: string; warehouseLocation?: string; notes?: string }) => {
      const res = await api.post('/inventory', payload);
      const created: BatchSummaryItem = res.data.data;
      setBatches((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      selectBatch(created.id);
      await refreshBatches();
      return created;
    },
    [refreshBatches, selectBatch]
  );

  const deleteBatch = useCallback(
    async (batchId: string, force = false) => {
      await api.delete(`/inventory/${batchId}${force ? '?force=true' : ''}`);
      setBatches((prev) => prev.filter((b) => b.id !== batchId));
      setSelectedBatchId((prev) => {
        if (prev === batchId) {
          try {
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore
          }
          return '';
        }
        return prev;
      });
      setBatchVersion((v) => v + 1);
      await refreshBatches();
    },
    [refreshBatches]
  );

  const selectedBatch =
    batches.find((b) => b.id === selectedBatchId) || null;

  return (
    <BatchContext.Provider
      value={{
        batches,
        selectedBatchId,
        selectedBatch,
        loadingBatches,
        batchVersion,
        selectBatch,
        refreshBatches,
        createBatch,
        deleteBatch,
      }}
    >
      {children}
    </BatchContext.Provider>
  );
}

export function useActiveBatch() {
  const ctx = useContext(BatchContext);
  if (!ctx) {
    throw new Error('useActiveBatch must be used within BatchProvider');
  }
  return ctx;
}

