import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Category, SetStatus, UserCollectionItem } from '../types/database';

export interface CollectionStats {
  ownedCount: number;
  wishlistCount: number;
  toBuyCount: number;
  forSaleCount: number;
  soldCount: number;
  categoriesCount: number;
  totalPieces: number;
  totalSpent: number;
  officialValue: number;
  soldRecoveredAmount: number;
  soldCostDeducted: number;
}

interface ChangeStatusOptions {
  salePrice?: number | null;
}

function resolveItemCost(item: UserCollectionItem): number {
  if (item.is_gift) return 0;
  const raw = item.purchase_price ?? item.sets.official_price ?? 0;
  const num = Number(raw);
  return Number.isNaN(num) ? 0 : Math.max(0, num);
}

export function useCollection(userId: string | undefined) {
  const [items, setItems] = useState<UserCollectionItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setCategories([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [{ data: catData, error: catErr }, { data: colData, error: colErr }] =
        await Promise.all([
          supabase
            .from('categories')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: true }),
          supabase
            .from('user_collection')
            .select('*, sets(*), categories(*)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
        ]);

      if (catErr) throw catErr;
      if (colErr) throw colErr;

      setCategories((catData || []) as Category[]);
      setItems((colData || []) as UserCollectionItem[]);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement de la collection.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggleOwned = useCallback(
    async (item: UserCollectionItem) => {
      const nextStatus: SetStatus = item.status === 'OWNED' ? 'WISHLIST' : 'OWNED';
      const { error: err } = await supabase
        .from('user_collection')
        .update({
          status: nextStatus,
          sold_at: null,
        })
        .eq('id', item.id);

      if (err) {
        setError(err.message || 'Impossible de modifier le statut.');
        return;
      }

      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? { ...row, status: nextStatus, sold_at: null }
            : row
        )
      );
    },
    []
  );

  const changeStatus = useCallback(
    async (
      item: UserCollectionItem,
      nextStatus: SetStatus,
      options?: ChangeStatusOptions
    ) => {
      const updates: Record<string, any> = {
        status: nextStatus,
      };

      if (nextStatus === 'SOLD') {
        updates.sold_at = new Date().toISOString();
        if (options?.salePrice !== undefined) {
          updates.sale_price = options.salePrice;
        }
      } else {
        updates.sold_at = null;
      }

      const { error: err } = await supabase
        .from('user_collection')
        .update(updates)
        .eq('id', item.id);

      if (err) {
        setError(err.message || 'Impossible de mettre à jour le statut.');
        return;
      }

      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                status: nextStatus,
                sold_at: updates.sold_at,
                sale_price:
                  updates.sale_price !== undefined
                    ? updates.sale_price
                    : row.sale_price,
              }
            : row
        )
      );
    },
    []
  );

  const duplicateForSale = useCallback(
    async (
      sourceItem: UserCollectionItem,
      options?: { purchasePrice?: number | null; isGift?: boolean; notes?: string | null }
    ) => {
      if (!userId) return;
      setError(null);

      const payload: Record<string, any> = {
        user_id: userId,
        set_id: sourceItem.set_id,
        category_id: sourceItem.category_id,
        status: 'FOR_SALE',
        condition: sourceItem.condition ?? null,
        purchase_price:
          options?.purchasePrice !== undefined
            ? options.purchasePrice
            : sourceItem.purchase_price,
        purchase_date: sourceItem.purchase_date,
        is_gift: options?.isGift !== undefined ? options.isGift : Boolean(sourceItem.is_gift),
        notes:
          options?.notes !== undefined
            ? options.notes
            : sourceItem.notes
            ? `${sourceItem.notes} (Exemplaire en vente)`
            : 'Exemplaire en vente (doublon)',
        missing_items: Array.isArray(sourceItem.missing_items) ? sourceItem.missing_items : [],
      };

      const { data: inserted, error: err } = await supabase
        .from('user_collection')
        .insert(payload)
        .select('*, sets(*), categories(*)')
        .single();

      if (err) {
        setError(
          `Impossible de créer le doublon en vente : ${err.message}`
        );
        return;
      }

      if (inserted) {
        setItems((prev) => [inserted as UserCollectionItem, ...prev]);
      }
    },
    [userId]
  );

  const removeItem = useCallback(async (itemId: string) => {
    const { error: err } = await supabase
      .from('user_collection')
      .delete()
      .eq('id', itemId);

    if (err) {
      setError(err.message || 'Impossible de supprimer ce set.');
      return;
    }

    setItems((prev) => prev.filter((row) => row.id !== itemId));
  }, []);

  const createCategory = useCallback(
    async (payload: {
      name: string;
      description?: string;
      color?: string;
      image_url?: string;
    }) => {
      if (!userId) return;
      const { data, error: err } = await supabase
        .from('categories')
        .insert({
          user_id: userId,
          name: payload.name.trim(),
          description: payload.description?.trim() || null,
          color: payload.color || '#FE5000',
          image_url: payload.image_url?.trim() || null,
        })
        .select()
        .single();

      if (!err && data) {
        setCategories((prev) => [...prev, data as Category]);
      }
    },
    [userId]
  );

  const updateCategory = useCallback(
    async (
      id: string,
      payload: {
        name: string;
        description?: string;
        color?: string;
        image_url?: string;
      }
    ) => {
      const { data, error: err } = await supabase
        .from('categories')
        .update({
          name: payload.name.trim(),
          description: payload.description?.trim() || null,
          color: payload.color || '#FE5000',
          image_url: payload.image_url?.trim() || null,
        })
        .eq('id', id)
        .select()
        .single();

      if (!err && data) {
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? (data as Category) : c))
        );
      }
    },
    []
  );

  const deleteCategory = useCallback(
    async (catId: string, fallbackCategoryId: string | null) => {
      await supabase
        .from('user_collection')
        .update({ category_id: fallbackCategoryId })
        .eq('category_id', catId);

      const { error: err } = await supabase
        .from('categories')
        .delete()
        .eq('id', catId);

      if (!err) {
        setCategories((prev) => prev.filter((c) => c.id !== catId));
        setItems((prev) =>
          prev.map((row) =>
            row.category_id === catId ? { ...row, category_id: fallbackCategoryId } : row
          )
        );
      }
    },
    []
  );

  const stats = useMemo<CollectionStats>(() => {
    let ownedCount = 0;
    let wishlistCount = 0;
    let toBuyCount = 0;
    let forSaleCount = 0;
    let soldCount = 0;
    let totalPieces = 0;
    let grossSpent = 0;
    let soldCostDeducted = 0;
    let soldRecoveredAmount = 0;
    let officialValue = 0;

    for (const row of items) {
      const pieces = Number(row.sets?.pieces_count || 0);
      const offPrice = Number(row.sets?.official_price || 0);
      const itemCost = resolveItemCost(row);

      if (row.status === 'OWNED') {
        ownedCount += 1;
        totalPieces += pieces;
        grossSpent += itemCost;
        officialValue += offPrice;
      } else if (row.status === 'FOR_SALE') {
        forSaleCount += 1;
        totalPieces += pieces;
        grossSpent += itemCost;
        officialValue += offPrice;
      } else if (row.status === 'SOLD') {
        soldCount += 1;
        soldCostDeducted += itemCost;
        if (!row.is_gift && row.sale_price !== null && row.sale_price !== undefined) {
          const parsedSale = Number(row.sale_price);
          if (!Number.isNaN(parsedSale)) {
            soldRecoveredAmount += Math.max(0, parsedSale);
          }
        }
      } else if (row.status === 'WISHLIST') {
        wishlistCount += 1;
      } else if (row.status === 'TO_BUY') {
        toBuyCount += 1;
      }
    }

    const totalSpent = Math.max(0, Number((grossSpent - soldRecoveredAmount).toFixed(2)));

    return {
      ownedCount,
      wishlistCount,
      toBuyCount,
      forSaleCount,
      soldCount,
      categoriesCount: categories.length,
      totalPieces,
      totalSpent,
      officialValue: Number(officialValue.toFixed(2)),
      soldRecoveredAmount: Number(soldRecoveredAmount.toFixed(2)),
      soldCostDeducted: Number(soldCostDeducted.toFixed(2)),
    };
  }, [items, categories.length]);

  return {
    items,
    categories,
    loading,
    error,
    stats,
    refresh,
    toggleOwned,
    changeStatus,
    duplicateForSale,
    removeItem,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}