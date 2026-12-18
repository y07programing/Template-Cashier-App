import { useMemo, useState } from 'react';
import {
  ChevronUp,
  Clock,
  Minus,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Dish,
  DishCategory,
  HappyHourConfig,
  Order,
  OrderDiscountType,
  PaymentMethod,
} from '../types';
import {
  calculateOrderTotals,
  DISCOUNT_LABELS,
  formatCurrency,
  getDishEffectivePrice,
  isDishHappyHour,
  TABLE_OPTIONS,
} from '../utils/format';
import { DishVisual } from './DishVisual';
import { PaymentModal } from './PaymentModal';

const CATEGORIES: ('All' | DishCategory)[] = [
  'All',
  'Starters',
  'Mains',
  'Sides',
  'Drinks',
  'Desserts',
];

const DISCOUNT_OPTIONS: OrderDiscountType[] = [
  'none',
  'happy_hour',
  'industry_10',
  'courtesy_15',
  'comp_full',
];

interface RegisterViewProps {
  restaurantName: string;
  dishes: Dish[];
  orders: Order[];
  activeOrder: Order | null;
  happyHour: HappyHourConfig;
  taxRate: number;
  onSelectOrder: (orderId: string) => void;
  onNewOrder: () => void;
  onAddDish: (dish: Dish) => void;
  onUpdateItemQty: (lineId: string, delta: number) => void;
  onUpdateItemNote: (lineId: string, note: string) => void;
  onUpdateOrderMeta: (
    patch: Partial<Pick<Order, 'tableLabel' | 'covers' | 'orderNote' | 'discountType' | 'customDiscountAmount'>>
  ) => void;
  onClearDraft: () => void;
  onSendToKitchen: () => void;
  onToggleHappyHour: () => void;
  onUpdateHappyHour: (patch: Partial<HappyHourConfig>) => void;
  onCompletePayment: (payload: {
    orderId: string;
    paymentMethod: PaymentMethod;
    tipAmount: number;
    amountTendered?: number;
    splitDetails?: { cardAmount: number; cashAmount: number };
    printAfter: boolean;
  }) => void;
}

export function RegisterView({
  restaurantName,
  dishes,
  orders,
  activeOrder,
  happyHour,
  taxRate,
  onSelectOrder,
  onNewOrder,
  onAddDish,
  onUpdateItemQty,
  onUpdateItemNote,
  onUpdateOrderMeta,
  onClearDraft,
  onSendToKitchen,
  onToggleHappyHour,
  onUpdateHappyHour,
  onCompletePayment,
}: RegisterViewProps) {
  const [category, setCategory] = useState<'All' | DishCategory>('All');
  const [search, setSearch] = useState('');
  const [showHHSettings, setShowHHSettings] = useState(false);
  const [editingNoteLineId, setEditingNoteLineId] = useState<string | null>(null);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  const openTabs = useMemo(
    () => orders.filter((o) => o.status !== 'paid'),
    [orders]
  );

  const qtyByDishId = useMemo(() => {
    const map: Record<string, number> = {};
    if (!activeOrder) return map;
    for (const item of activeOrder.items) {
      map[item.dishId] = (map[item.dishId] || 0) + item.quantity;
    }
    return map;
  }, [activeOrder]);

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      if (category !== 'All' && d.category !== category) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dishes, category, search]);

  const totals = useMemo(() => {
    if (!activeOrder) return null;
    return calculateOrderTotals(activeOrder, happyHour, taxRate, happyHour.active);
  }, [activeOrder, happyHour, taxRate]);

  const toggleHHCategory = (cat: DishCategory) => {
    const exists = happyHour.categories.includes(cat);
    const next = exists
      ? happyHour.categories.filter((c) => c !== cat)
      : [...happyHour.categories, cat];
    onUpdateHappyHour({ categories: next });
  };

  const renderTicketContent = (inDrawer = false) => {
    if (!activeOrder || !totals) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <p className="font-display text-2xl font-medium text-ink">Ready for a new order</p>
          <p className="mt-2 max-w-[240px] text-sm text-ink-secondary">
            Tap any dish photo to start building a ticket, or open a fresh table tab.
          </p>
          <button
            type="button"
            onClick={onNewOrder}
            className="tap-target mt-5 min-h-[48px] rounded-xl bg-sage px-6 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
          >
            Start order
          </button>
        </div>
      );
    }

    const hhAppliedLive = happyHour.active || activeOrder.discountType === 'happy_hour';

    return (
      <div className="flex h-full flex-col">
        {/* Open tabs strip */}
        {openTabs.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-hairline px-4 py-2.5 quiet-scroll">
            {openTabs.map((tab) => {
              const isSelected = tab.id === activeOrder.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectOrder(tab.id)}
                  className={`tap-target shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${
                    isSelected
                      ? 'bg-ink text-[#FAF8F4]'
                      : 'bg-parchment text-ink-secondary hover:bg-linen hover:text-ink'
                  }`}
                >
                  {tab.tableLabel} · #{tab.ticketNumber}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onNewOrder}
              aria-label="Start new table ticket"
              className="tap-target flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-secondary hover:bg-parchment hover:text-ink"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Ticket Header */}
        <div className="border-b border-hairline px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-xs text-ink-muted">
                Ticket #{activeOrder.ticketNumber}
                {activeOrder.status === 'sent' && ' · In kitchen'}
              </p>
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
                {activeOrder.tableLabel}
              </h2>
            </div>
            {inDrawer && (
              <button
                type="button"
                onClick={() => setMobileTicketOpen(false)}
                aria-label="Close order drawer"
                className="tap-target flex h-11 w-11 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            )}
            {!inDrawer && activeOrder.items.length > 0 && (
              <button
                type="button"
                onClick={onClearDraft}
                aria-label="Clear ticket items"
                title="Clear ticket"
                className="tap-target flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-parchment hover:text-burgundy"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1 block text-xs text-ink-muted">Table</span>
              <select
                value={activeOrder.tableLabel}
                onChange={(e) => onUpdateOrderMeta({ tableLabel: e.target.value })}
                className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 text-sm font-medium text-ink focus:border-sage focus:outline-none"
              >
                {TABLE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <span className="mb-1 block text-xs text-ink-muted">Guests</span>
              <div className="flex h-11 items-center justify-between rounded-xl border border-hairline bg-canvas px-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOrderMeta({ covers: Math.max(1, activeOrder.covers - 1) })
                  }
                  aria-label="Decrease guest count"
                  className="tap-target flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono text-sm font-medium tabular-nums text-ink">
                  {activeOrder.covers}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOrderMeta({ covers: Math.min(24, activeOrder.covers + 1) })
                  }
                  aria-label="Increase guest count"
                  className="tap-target flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Order Lines */}
        <div className="flex-1 overflow-y-auto px-5 py-3 quiet-scroll">
          {activeOrder.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="font-display text-lg text-ink">No dishes added yet</p>
              <p className="mt-1 text-xs text-ink-muted">
                Tap any available dish on the left to add it to {activeOrder.tableLabel}.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {activeOrder.items.map((item) => {
                const eligible =
                  item.happyHourEligible || happyHour.categories.includes(item.category);
                const lineGross = item.unitPrice * item.quantity;
                const lineDiscounted =
                  hhAppliedLive && eligible
                    ? lineGross * (1 - happyHour.discountPercent / 100)
                    : lineGross;
                const isEditingNote = editingNoteLineId === item.lineId;

                return (
                  <li key={item.lineId} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug text-ink">
                          {item.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                          <span className="font-mono tabular-nums">
                            {formatCurrency(item.unitPrice)} each
                          </span>
                          {hhAppliedLive && eligible && (
                            <span className="text-brass">
                              · {happyHour.discountPercent}% off
                            </span>
                          )}
                        </div>
                        {item.note && !isEditingNote && (
                          <p className="mt-1 text-xs italic text-ink-secondary">
                            “{item.note}”
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        {hhAppliedLive && eligible ? (
                          <>
                            <p className="font-mono text-xs line-through tabular-nums text-ink-muted">
                              {formatCurrency(lineGross)}
                            </p>
                            <p className="font-mono text-sm font-medium tabular-nums text-brass">
                              {formatCurrency(lineDiscounted)}
                            </p>
                          </>
                        ) : (
                          <p className="font-mono text-sm font-medium tabular-nums text-ink">
                            {formatCurrency(lineGross)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-xl border border-hairline bg-canvas p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateItemQty(item.lineId, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="tap-target flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[28px] text-center font-mono text-sm font-medium tabular-nums text-ink">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateItemQty(item.lineId, 1)}
                          aria-label={`Add one ${item.name}`}
                          className="tap-target flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteLineId(isEditingNote ? null : item.lineId)
                        }
                        className="tap-target min-h-[40px] rounded-lg px-2.5 text-xs font-medium text-ink-secondary hover:bg-parchment hover:text-ink"
                      >
                        {isEditingNote ? 'Done' : item.note ? 'Edit note' : 'Add note'}
                      </button>
                    </div>

                    {isEditingNote && (
                      <div className="mt-2.5 space-y-2">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => onUpdateItemNote(item.lineId, e.target.value)}
                          placeholder="e.g., Sauce on side, no dairy, split plate"
                          className="h-10 w-full rounded-lg border border-hairline bg-surface px-3 text-xs text-ink focus:border-sage focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {['Split plate', 'No dairy', 'Sauce on side', 'Allergy'].map(
                            (preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  onUpdateItemNote(
                                    item.lineId,
                                    item.note ? `${item.note}, ${preset}` : preset
                                  )
                                }
                                className="tap-target rounded-md border border-hairline bg-canvas px-2 py-1 text-[11px] text-ink-secondary hover:bg-parchment hover:text-ink"
                              >
                                {preset}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Discount, Totals & Actions */}
        <div className="border-t border-hairline bg-canvas/70 px-5 py-4">
          <div className="mb-3 grid grid-cols-1 gap-2">
            <select
              aria-label="Apply discount"
              value={activeOrder.discountType}
              onChange={(e) =>
                onUpdateOrderMeta({
                  discountType: e.target.value as OrderDiscountType,
                })
              }
              className="h-10 w-full rounded-xl border border-hairline bg-surface px-3 text-xs font-medium text-ink focus:border-sage focus:outline-none"
            >
              {DISCOUNT_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {DISCOUNT_LABELS[key]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={activeOrder.orderNote}
              onChange={(e) => onUpdateOrderMeta({ orderNote: e.target.value })}
              placeholder="Kitchen note (e.g., Fire mains together)"
              className="h-10 w-full rounded-xl border border-hairline bg-surface px-3 text-xs text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-ink-secondary">
              <span>Subtotal ({totals.itemCount})</span>
              <span className="font-mono tabular-nums text-ink">
                {formatCurrency(totals.grossSubtotal)}
              </span>
            </div>
            {totals.happyHourDiscount > 0 && (
              <div className="flex justify-between text-brass">
                <span>Happy Hour ({happyHour.discountPercent}%)</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(totals.happyHourDiscount)}
                </span>
              </div>
            )}
            {totals.otherDiscount > 0 && (
              <div className="flex justify-between text-brass">
                <span>Discount</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(totals.otherDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-ink-secondary">
              <span>Tax ({(taxRate * 100).toFixed(1)}%)</span>
              <span className="font-mono tabular-nums text-ink">
                {formatCurrency(totals.taxAmount)}
              </span>
            </div>
            <div className="flex justify-between border-t border-hairline pt-2 text-base font-semibold text-ink">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(totals.grandTotal)}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <button
              type="button"
              disabled={activeOrder.items.length === 0}
              onClick={onSendToKitchen}
              className="tap-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              {activeOrder.status === 'sent' ? 'Update kitchen' : 'Send to kitchen'}
            </button>
            <button
              type="button"
              disabled={activeOrder.items.length === 0}
              onClick={() => setPaymentOrder(activeOrder)}
              className="tap-target flex min-h-[48px] items-center justify-center rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              Take payment
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
      {/* Main Menu Catalog */}
      <section className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pr-6">
        {/* Toolbar: Title, Search, Happy Hour Control */}
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs text-ink-muted">Tap a dish photo to add it to the open ticket</p>
            <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              Menu register
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search menu dishes"
                className="h-11 w-full rounded-xl border border-hairline bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none sm:w-56"
              />
            </div>

            <button
              type="button"
              onClick={onToggleHappyHour}
              className={`tap-target flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-medium whitespace-nowrap shrink-0 ${
                happyHour.active
                  ? 'border-brass/40 bg-brass-soft text-brass'
                  : 'border-hairline bg-surface text-ink-secondary hover:bg-parchment hover:text-ink'
              }`}
            >
              <Clock className="h-4 w-4" />
              {happyHour.active
                ? `Happy Hour on · ${happyHour.discountPercent}% off`
                : 'Happy Hour off'}
            </button>

            <button
              type="button"
              onClick={() => setShowHHSettings((v) => !v)}
              aria-label="Configure happy hour rules"
              className={`tap-target flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                showHHSettings
                  ? 'border-ink bg-ink text-[#FAF8F4]'
                  : 'border-hairline bg-surface text-ink-secondary hover:bg-parchment hover:text-ink'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Expandable Happy Hour Settings */}
        {showHHSettings && (
          <div className="mb-5 rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-display text-lg font-medium text-ink">
                  Happy Hour rules
                </h3>
                <p className="text-xs text-ink-muted">{happyHour.label}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink-muted">Discount</span>
                {[15, 20, 25, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => onUpdateHappyHour({ discountPercent: pct })}
                    className={`tap-target min-h-[40px] rounded-lg border px-3 font-mono text-xs font-medium tabular-nums ${
                      happyHour.discountPercent === pct
                        ? 'border-sage bg-sage text-[#FAF8F4]'
                        : 'border-hairline bg-canvas text-ink hover:bg-parchment'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
              <span className="mr-1 text-xs text-ink-muted">Applies to</span>
              {(['Starters', 'Drinks', 'Sides', 'Mains', 'Desserts'] as DishCategory[]).map(
                (cat) => {
                  const selected = happyHour.categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleHHCategory(cat)}
                      className={`tap-target min-h-[40px] rounded-lg border px-3 text-xs font-medium ${
                        selected
                          ? 'border-brass/40 bg-brass-soft text-brass'
                          : 'border-hairline bg-canvas text-ink-secondary hover:bg-parchment'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* Category Filter Segmented Tabs */}
        <div
          className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-1 quiet-scroll"
          role="tablist"
          aria-label="Menu categories"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`tap-target min-h-[44px] shrink-0 whitespace-nowrap rounded-xl px-4 text-sm font-medium ${
                  active
                    ? 'bg-ink text-[#FAF8F4]'
                    : 'bg-parchment/80 text-ink-secondary hover:bg-linen hover:text-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Dish Photo Grid */}
        {filteredDishes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-hairline bg-surface py-16 text-center">
            <p className="font-display text-2xl text-ink">No matching dishes</p>
            <p className="mt-1 text-sm text-ink-secondary">
              Try a different search term or switch back to All categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
              }}
              className="tap-target mt-4 min-h-[44px] rounded-xl border border-hairline-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-parchment"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 xl:grid-cols-3">
            {filteredDishes.map((dish) => {
              const inOrderQty = qtyByDishId[dish.id] || 0;
              const hhEligible = isDishHappyHour(dish, happyHour);
              const showHH = happyHour.active && hhEligible;
              const effectivePrice = getDishEffectivePrice(dish, happyHour);
              const isLowStock =
                !dish.soldOut &&
                dish.stockCount !== null &&
                dish.stockCount <= dish.lowStockThreshold;

              return (
                <button
                  key={dish.id}
                  type="button"
                  disabled={dish.soldOut}
                  onClick={() => onAddDish(dish)}
                  className={`tap-target group flex flex-col overflow-hidden rounded-2xl border text-left ${
                    dish.soldOut
                      ? 'cursor-not-allowed border-hairline bg-parchment/60 opacity-70'
                      : inOrderQty > 0
                        ? 'border-sage bg-surface shadow-sm'
                        : 'border-hairline bg-surface hover:border-hairline-strong hover:shadow-sm'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-parchment">
                    <DishVisual
                      dish={dish}
                      className={`transition-transform duration-300 ${
                        dish.soldOut ? 'grayscale-[45%]' : 'group-hover:scale-[1.03]'
                      }`}
                    />
                    {dish.soldOut && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#24211D]/45 backdrop-blur-[1px]">
                        <span className="font-display text-xl font-medium tracking-wide text-[#FAF8F4]">
                          Sold out
                        </span>
                      </div>
                    )}
                    {!dish.soldOut && inOrderQty > 0 && (
                      <span
                        className="absolute right-3 top-3 flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-sage px-2 font-mono text-xs font-semibold tabular-nums text-[#FAF8F4] shadow-sm"
                        aria-label={`${inOrderQty} in order`}
                      >
                        ×{inOrderQty}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                    <div>
                      <h3 className="font-display text-lg font-medium leading-snug text-ink sm:text-[19px]">
                        {dish.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                        {dish.description}
                      </p>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-hairline/70 pt-2.5">
                      <div className="truncate text-xs text-ink-muted">
                        <span>{dish.category}</span>
                        {dish.dietary && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{dish.dietary}</span>
                          </>
                        )}
                        {isLowStock && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-medium text-brass">
                              {dish.stockCount} left
                            </span>
                          </>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        {showHH ? (
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-mono text-xs line-through tabular-nums text-ink-muted">
                              {formatCurrency(dish.price)}
                            </span>
                            <span className="font-mono text-sm font-semibold tabular-nums text-brass">
                              {formatCurrency(effectivePrice)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-sm font-medium tabular-nums text-ink">
                            {formatCurrency(dish.price)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Desktop Sticky Order Ticket Rail */}
      <aside
        aria-label="Current order ticket"
        className="hidden lg:sticky lg:top-[69px] lg:flex lg:h-[calc(100vh-69px)] lg:w-[390px] xl:w-[410px] lg:shrink-0 lg:flex-col lg:border-l lg:border-hairline lg:bg-surface"
      >
        {renderTicketContent(false)}
      </aside>

      {/* Mobile / Tablet Compact Bottom Order Bar */}
      {!mobileTicketOpen && (
        <div className="no-print fixed bottom-[64px] left-0 right-0 z-30 border-t border-hairline bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTicketOpen(true)}
            className="tap-target flex min-h-[48px] w-full items-center justify-between rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4]"
          >
            <span className="flex items-center gap-2">
              <ChevronUp className="h-4 w-4" />
              {activeOrder
                ? `${activeOrder.tableLabel} · ${totals?.itemCount || 0} items`
                : 'Open order'}
            </span>
            <span className="font-mono tabular-nums">
              {formatCurrency(totals?.grandTotal || 0)}
            </span>
          </button>
        </div>
      )}

      {/* Mobile / Tablet Slide-Up Order Drawer */}
      {mobileTicketOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/45 backdrop-blur-[2px] lg:hidden">
          <div className="flex h-[88vh] flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl">
            {renderTicketContent(true)}
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentOrder && (
        <PaymentModal
          order={paymentOrder}
          happyHour={happyHour}
          taxRate={taxRate}
          restaurantName={restaurantName}
          onClose={() => {
            setPaymentOrder(null);
            setMobileTicketOpen(false);
          }}
          onCompletePayment={onCompletePayment}
        />
      )}
    </div>
  );
}
