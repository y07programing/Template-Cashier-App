import { useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import type { Dish, DishCategory } from '../types';
import { formatCurrency } from '../utils/format';
import { DishVisual } from './DishVisual';

interface InventoryViewProps {
  dishes: Dish[];
  onToggleSoldOut: (dishId: string) => void;
  onUpdateDish: (dishId: string, patch: Partial<Dish>) => void;
  onAddDish: (dish: Omit<Dish, 'id'>) => void;
}

const CATEGORIES: ('All' | DishCategory)[] = [
  'All',
  'Starters',
  'Mains',
  'Sides',
  'Drinks',
  'Desserts',
];

export function InventoryView({
  dishes,
  onToggleSoldOut,
  onUpdateDish,
  onAddDish,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | DishCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'low' | 'sold_out'>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add dish form
  const [name, setName] = useState('');
  const [cat, setCat] = useState<DishCategory>('Mains');
  const [price, setPrice] = useState('22');
  const [desc, setDesc] = useState('');
  const [stock, setStock] = useState('12');
  const [hhEligible, setHhEligible] = useState(false);

  const counts = useMemo(() => {
    const soldOut = dishes.filter((d) => d.soldOut).length;
    const low = dishes.filter(
      (d) => !d.soldOut && d.stockCount !== null && d.stockCount <= d.lowStockThreshold
    ).length;
    const available = dishes.length - soldOut;
    return { total: dishes.length, available, low, soldOut };
  }, [dishes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      if (category !== 'All' && d.category !== category) return false;
      if (statusFilter === 'available' && d.soldOut) return false;
      if (statusFilter === 'sold_out' && !d.soldOut) return false;
      if (
        statusFilter === 'low' &&
        (d.soldOut || d.stockCount === null || d.stockCount > d.lowStockThreshold)
      ) {
        return false;
      }
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dishes, search, category, statusFilter]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(price);
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) return;
    const parsedStock = stock.trim() === '' ? null : Math.max(0, parseInt(stock, 10) || 0);
    onAddDish({
      name: name.trim(),
      category: cat,
      description: desc.trim() || 'Seasonal kitchen special.',
      price: Math.round(parsedPrice * 100) / 100,
      happyHourEligible: hhEligible,
      soldOut: parsedStock === 0,
      stockCount: parsedStock,
      lowStockThreshold: 4,
      prepMinutes: 10,
    });
    setName('');
    setPrice('22');
    setDesc('');
    setStock('12');
    setHhEligible(false);
    setShowAddModal(false);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:pb-12">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-ink-muted">
            Marking a dish sold out immediately locks it on the Register
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Menu inventory
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="tap-target flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add daily special
        </button>
      </div>

      {/* Summary Strip */}
      <div className="mb-6 grid grid-cols-2 gap-4 rounded-2xl border border-hairline bg-surface p-5 sm:grid-cols-4 sm:divide-x sm:divide-hairline">
        <div className="sm:pr-4">
          <p className="text-xs text-ink-muted">Total dishes</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
            {counts.total}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-ink-muted">Available</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-sage">
            {counts.available}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-ink-muted">Low stock</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-brass">
            {counts.low}
          </p>
        </div>
        <div className="sm:pl-4">
          <p className="text-xs text-ink-muted">Sold out (86)</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-burgundy">
            {counts.soldOut}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 quiet-scroll">
          {(['all', 'available', 'low', 'sold_out'] as const).map((st) => {
            const active = statusFilter === st;
            const labels = {
              all: 'All statuses',
              available: 'Available',
              low: `Low stock (${counts.low})`,
              sold_out: `Sold out (${counts.soldOut})`,
            };
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`tap-target min-h-[42px] shrink-0 whitespace-nowrap rounded-xl px-4 text-xs font-medium ${
                  active
                    ? 'bg-ink text-[#FAF8F4]'
                    : 'bg-parchment/80 text-ink-secondary hover:bg-linen hover:text-ink'
                }`}
              >
                {labels[st]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'All' | DishCategory)}
            className="h-11 rounded-xl border border-hairline bg-surface px-3 text-sm text-ink focus:border-sage focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu..."
              className="h-11 w-full rounded-xl border border-hairline bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-sage focus:outline-none sm:w-52"
            />
          </div>
        </div>
      </div>

      {/* Inventory Rows */}
      <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-2xl text-ink">No dishes match those filters</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
                setStatusFilter('all');
              }}
              className="tap-target mt-4 min-h-[42px] rounded-xl border border-hairline-strong bg-surface px-5 text-sm font-medium text-ink"
            >
              Show all dishes
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {filtered.map((dish) => {
              const isLow =
                !dish.soldOut &&
                dish.stockCount !== null &&
                dish.stockCount <= dish.lowStockThreshold;

              return (
                <li
                  key={dish.id}
                  className={`flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between ${
                    dish.soldOut ? 'bg-parchment/45' : ''
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-hairline bg-parchment">
                      <DishVisual
                        dish={dish}
                        className={dish.soldOut ? 'grayscale-[60%] opacity-75' : ''}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h3 className="font-display text-lg font-medium text-ink">
                          {dish.name}
                        </h3>
                        <span className="font-mono text-sm tabular-nums text-ink-secondary">
                          {formatCurrency(dish.price)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {dish.category}
                        {dish.dietary ? ` · ${dish.dietary}` : ''}
                        {' · '}
                        {dish.soldOut ? (
                          <span className="font-medium text-burgundy">Sold out</span>
                        ) : isLow ? (
                          <span className="font-medium text-brass">
                            Low stock ({dish.stockCount} left)
                          </span>
                        ) : dish.stockCount === null ? (
                          <span>Untracked</span>
                        ) : (
                          <span className="text-sage">In stock ({dish.stockCount})</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
                    {/* Happy Hour Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDish(dish.id, {
                          happyHourEligible: !dish.happyHourEligible,
                        })
                      }
                      className={`tap-target min-h-[42px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                        dish.happyHourEligible
                          ? 'border-brass/40 bg-brass-soft text-brass'
                          : 'border-hairline bg-canvas text-ink-muted hover:text-ink'
                      }`}
                    >
                      {dish.happyHourEligible ? 'Happy Hour item' : 'Regular price'}
                    </button>

                    {/* Stock Count Stepper */}
                    <div className="flex items-center gap-1 rounded-xl border border-hairline bg-canvas p-0.5">
                      <button
                        type="button"
                        aria-label={`Decrease stock for ${dish.name}`}
                        onClick={() => {
                          const current = dish.stockCount ?? 10;
                          const next = Math.max(0, current - 1);
                          onUpdateDish(dish.id, {
                            stockCount: next,
                            soldOut: next === 0 ? true : dish.soldOut,
                          });
                        }}
                        className="tap-target flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Click to toggle tracked vs unlimited"
                        onClick={() =>
                          onUpdateDish(dish.id, {
                            stockCount: dish.stockCount === null ? 10 : null,
                          })
                        }
                        className="min-w-[54px] px-1 text-center font-mono text-xs font-medium tabular-nums text-ink hover:underline"
                      >
                        {dish.stockCount === null ? '∞' : `${dish.stockCount} left`}
                      </button>
                      <button
                        type="button"
                        aria-label={`Increase stock for ${dish.name}`}
                        onClick={() => {
                          const current = dish.stockCount ?? 0;
                          const next = current + 1;
                          onUpdateDish(dish.id, {
                            stockCount: next,
                            soldOut: false,
                          });
                        }}
                        className="tap-target flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-parchment"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Sold Out (86) Large Action */}
                    <button
                      type="button"
                      onClick={() => onToggleSoldOut(dish.id)}
                      className={`tap-target min-h-[44px] min-w-[128px] rounded-xl border px-4 text-xs font-medium whitespace-nowrap ${
                        dish.soldOut
                          ? 'border-sage bg-sage text-[#FAF8F4] hover:bg-sage-hover'
                          : 'border-burgundy/40 bg-burgundy-soft text-burgundy hover:bg-burgundy hover:text-[#FAF8F4]'
                      }`}
                    >
                      {dish.soldOut ? 'Restore dish' : 'Mark sold out'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add Daily Special Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Add daily special"
        >
          <form
            onSubmit={handleAddSubmit}
            className="w-full max-w-md rounded-t-3xl border border-hairline bg-surface p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                Add daily special
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="tap-target flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Dish name</span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Grilled Halibut Collar"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Category</span>
                  <select
                    value={cat}
                    onChange={(e) => setCat(e.target.value as DishCategory)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-2 text-sm text-ink"
                  >
                    {(['Starters', 'Mains', 'Sides', 'Drinks', 'Desserts'] as DishCategory[]).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Price ($)</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.5"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Portions</span>
                  <input
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="∞"
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Short description</span>
                <input
                  type="text"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Key ingredients or preparation"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-hairline bg-canvas px-3.5">
                <input
                  type="checkbox"
                  checked={hhEligible}
                  onChange={(e) => setHhEligible(e.target.checked)}
                  className="h-4 w-4 accent-[#334E3F]"
                />
                <span className="text-sm text-ink">Eligible for Happy Hour discount</span>
              </label>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="tap-target min-h-[48px] rounded-xl border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-parchment"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tap-target min-h-[48px] rounded-xl bg-sage text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
              >
                Add to menu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
