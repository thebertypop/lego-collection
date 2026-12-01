import React from 'react';
import {
  Check,
  Package,
  Calendar,
  Layers,
  Euro,
  Sparkles,
  ShoppingCart,
  Gift,
  Tag,
  BadgeCheck,
  CopyPlus,
} from 'lucide-react';
import type { SetStatus, UserCollectionItem } from '../../types/database';

interface SetCardProps {
  item: UserCollectionItem;
  onSelectSet: (item: UserCollectionItem) => void;
  onToggleOwned: (item: UserCollectionItem) => void;
  onChangeStatus: (
    item: UserCollectionItem,
    newStatus: SetStatus,
    options?: { salePrice?: number | null }
  ) => void;
  onOpenContent: (item: UserCollectionItem) => void;
  onOpenCompare: (item: UserCollectionItem) => void;
  onDuplicateForSale?: (item: UserCollectionItem) => void;
}

const STATUS_CONFIG: Record<
  SetStatus,
  {
    label: string;
    badgeClass: string;
    borderClass: string;
    activeBtnClass: string;
  }
> = {
  OWNED: {
    label: 'Possédé',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800',
    borderClass: 'border-emerald-500/40',
    activeBtnClass:
      'bg-emerald-600 text-white border-emerald-600 shadow-2xs',
  },
  WISHLIST: {
    label: 'Souhaité',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800',
    borderClass: 'border-amber-500/40',
    activeBtnClass:
      'bg-amber-500 text-white border-amber-500 shadow-2xs',
  },
  TO_BUY: {
    label: 'À acheter',
    badgeClass:
      'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/80 dark:text-sky-300 dark:border-sky-800',
    borderClass: 'border-sky-500/40',
    activeBtnClass:
      'bg-sky-600 text-white border-sky-600 shadow-2xs',
  },
  FOR_SALE: {
    label: 'À vendre',
    badgeClass:
      'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-800',
    borderClass: 'border-purple-500/40',
    activeBtnClass:
      'bg-purple-600 text-white border-purple-600 shadow-2xs',
  },
  SOLD: {
    label: 'Vendu',
    badgeClass:
      'bg-zinc-200 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
    borderClass: 'border-zinc-400/50 dark:border-zinc-700',
    activeBtnClass:
      'bg-zinc-700 text-white border-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:border-zinc-200 shadow-2xs',
  },
};

const CONDITION_LABELS: Record<string, string> = {
  NEW_SEALED: 'Neuf scellé',
  NEW_OPENED: 'Neuf ouvert',
  USED_COMPLETE: 'Occasion complet',
  USED_INCOMPLETE: 'Occasion incomplet',
  TO_VERIFY: 'À vérifier',
};

export const SetCard: React.FC<SetCardProps> = ({
  item,
  onSelectSet,
  onToggleOwned,
  onChangeStatus,
  onOpenContent,
  onOpenCompare,
  onDuplicateForSale,
}) => {
  const { sets: legoSet, categories: category, status } = item;
  const isOwned = status === 'OWNED';
  const statusStyle = STATUS_CONFIG[status] || STATUS_CONFIG.OWNED;
  const isGift = Boolean(item.is_gift);

  const missingList = item.missing_items || [];
  const missingTotalQty = missingList.reduce(
    (sum, entry) => sum + (Number(entry.quantity_missing) || 0),
    0
  );

  const displayNameFr = legoSet.name_fr || legoSet.name;
  const displayNameEn = legoSet.name;

  const hasPurchasePrice =
    item.purchase_price !== null &&
    item.purchase_price !== undefined &&
    !Number.isNaN(Number(item.purchase_price));
  const hasOfficialPrice =
    legoSet.official_price !== null &&
    legoSet.official_price !== undefined &&
    !Number.isNaN(Number(legoSet.official_price));
  const hasSalePrice =
    item.sale_price !== null &&
    item.sale_price !== undefined &&
    !Number.isNaN(Number(item.sale_price));

  const profitAmount =
    status === 'SOLD' && hasSalePrice && !isGift
      ? Number(item.sale_price) -
        (hasPurchasePrice
          ? Number(item.purchase_price)
          : hasOfficialPrice
          ? Number(legoSet.official_price)
          : 0)
      : null;

  const handleMarkAsSold = () => {
    const defaultVal = hasSalePrice
      ? String(item.sale_price)
      : hasPurchasePrice
      ? String(item.purchase_price)
      : '';
    const rawSale = window.prompt(
      'Prix de vente (€) (sera soustrait du total dépensé pour inclure le bénéfice) :',
      defaultVal
    );
    if (rawSale === null) return;
    const normalized = rawSale.trim().replace(',', '.');
    const parsedSale =
      normalized !== '' && !Number.isNaN(Number(normalized))
        ? Number(normalized)
        : null;
    onChangeStatus(item, 'SOLD', { salePrice: parsedSale });
  };

  return (
    <article
      onClick={() => onSelectSet(item)}
      className={`group bg-white dark:bg-zinc-900 rounded-2xl border ${statusStyle.borderClass} hover:border-[#FE5000] shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer`}
    >
      {/* Visuel sur fond blanc pour garder un bon contraste même en mode nuit */}
      <div className="relative h-44 bg-white flex items-center justify-center p-4 border-b border-zinc-200 dark:border-zinc-800">
        {legoSet.image_url ? (
          <img
            src={legoSet.image_url}
            alt={displayNameFr}
            loading="lazy"
            className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-zinc-400 gap-1.5">
            <Package className="w-8 h-8" />
            <span className="text-[11px]">Aucune image</span>
          </div>
        )}

        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-mono font-bold">
          #{legoSet.lego_set_number}
        </span>

        {legoSet.retired && (
          <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
            Retiré
          </span>
        )}

        {onDuplicateForSale && status !== 'SOLD' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicateForSale(item);
            }}
            title="Garder cet exemplaire et créer un double À vendre"
            className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold shadow-sm transition-colors"
          >
            <CopyPlus className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">+ Double</span>
          </button>
        )}
      </div>

      {/* Corps de la carte */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            {category ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 truncate">
                <span
                  style={{ backgroundColor: category.color }}
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                />
                <span className="truncate">{category.name}</span>
              </span>
            ) : (
              <span className="text-xs text-zinc-400">Sans catégorie</span>
            )}

            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0 whitespace-nowrap ${statusStyle.badgeClass}`}
            >
              {statusStyle.label}
            </span>
          </div>

          {/* Titre FR + titre EN multi-lignes */}
          <div className="space-y-1">
            <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-100 leading-snug">
              {displayNameFr}
            </h3>
            {displayNameEn && displayNameEn !== displayNameFr && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug line-clamp-2">
                {displayNameEn}
              </p>
            )}
          </div>

          {/* Métadonnées : année + nombre de pièces + état du set à droite */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400 pt-1">
            {legoSet.year && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                {legoSet.year}
              </span>
            )}
            {legoSet.pieces_count !== null && legoSet.pieces_count !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-zinc-400" />
                {legoSet.pieces_count.toLocaleString('fr-FR')} pcs
              </span>
            )}
            {item.condition && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-[11px]">
                {CONDITION_LABELS[item.condition] || item.condition}
              </span>
            )}
          </div>

          {/* Prix : prix payé (avec icône cadeau si cadeau) + prix officiel + prix vendu / bénéfice */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-0.5">
            {hasPurchasePrice && (
              <span
                title={
                  isGift
                    ? item.gift_from
                      ? `Cadeau offert par ${item.gift_from}`
                      : 'Cadeau'
                    : undefined
                }
                className={`inline-flex items-center gap-1 ${
                  isOwned
                    ? 'font-bold text-[#FE5000]'
                    : 'font-semibold text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {isOwned && <Euro className="w-3.5 h-3.5" />}
                <span>Payé : {Number(item.purchase_price).toFixed(2)} €</span>
                {isGift && <Gift className="w-3.5 h-3.5 text-pink-500 shrink-0" />}
              </span>
            )}
            {!hasPurchasePrice && isGift && (
              <span
                title={item.gift_from ? `Cadeau offert par ${item.gift_from}` : 'Cadeau'}
                className="inline-flex items-center gap-1 font-semibold text-pink-600 dark:text-pink-400"
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>Cadeau{item.gift_from ? ` · ${item.gift_from}` : ''}</span>
              </span>
            )}
            {hasOfficialPrice && (
              <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
                {!isOwned && !hasPurchasePrice && (
                  <Euro className="w-3.5 h-3.5 text-[#FE5000]" />
                )}
                Prix off. : {Number(legoSet.official_price).toFixed(2)} €
              </span>
            )}
            {status === 'SOLD' && hasSalePrice && (
              <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                <span>Vendu : {Number(item.sale_price).toFixed(2)} €</span>
                {profitAmount !== null && profitAmount !== 0 && (
                  <span className="text-[11px]">
                    ({profitAmount > 0 ? `+${profitAmount.toFixed(2)} €` : `${profitAmount.toFixed(2)} €`})
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Boutons de statut complets + barre Contenu / Comparer en bas */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleOwned(item)}
              className={`flex-1 min-w-[88px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                isOwned
                  ? STATUS_CONFIG.OWNED.activeBtnClass
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-emerald-500'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Possédé</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeStatus(item, 'WISHLIST')}
              className={`flex-1 min-w-[88px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                status === 'WISHLIST'
                  ? STATUS_CONFIG.WISHLIST.activeBtnClass
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-amber-500'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Souhaité</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeStatus(item, 'TO_BUY')}
              className={`flex-1 min-w-[88px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                status === 'TO_BUY'
                  ? STATUS_CONFIG.TO_BUY.activeBtnClass
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-sky-500'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span>À acheter</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeStatus(item, 'FOR_SALE')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                status === 'FOR_SALE'
                  ? STATUS_CONFIG.FOR_SALE.activeBtnClass
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-purple-500'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>À vendre</span>
            </button>

            <button
              type="button"
              onClick={handleMarkAsSold}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                status === 'SOLD'
                  ? STATUS_CONFIG.SOLD.activeBtnClass
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-zinc-500'
              }`}
            >
              <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Vendu</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenContent(item)}
              className={`relative inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                missingTotalQty > 0
                  ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-[#FE5000] hover:text-[#FE5000]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Contenu</span>
              {missingTotalQty > 0 && (
                <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold leading-none shadow-xs">
                  -{missingTotalQty}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenCompare(item)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-200 hover:border-[#FE5000] hover:text-[#FE5000] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Euro className="w-3.5 h-3.5 shrink-0" />
              <span>Comparer</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};