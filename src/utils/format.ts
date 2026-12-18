import type { Dish, HappyHourConfig, Order, OrderTotals } from '../types';

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatClockTime(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function minutesSince(iso?: string, nowMs: number = Date.now()): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return 0;
  return Math.max(0, Math.floor((nowMs - ms) / 60000));
}

export function formatElapsed(iso?: string, nowMs: number = Date.now()): string {
  if (!iso) return '0:00';
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return '0:00';
  const totalSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function isDishHappyHour(dish: Pick<Dish, 'happyHourEligible' | 'category'>, hh: HappyHourConfig): boolean {
  return dish.happyHourEligible || hh.categories.includes(dish.category);
}

export function getDishEffectivePrice(
  dish: Pick<Dish, 'price' | 'happyHourEligible' | 'category'>,
  hh: HappyHourConfig
): number {
  if (!hh.active) return dish.price;
  if (!isDishHappyHour(dish, hh)) return dish.price;
  const discounted = dish.price * (1 - hh.discountPercent / 100);
  return Math.round(discounted * 100) / 100;
}

export function calculateOrderTotals(
  order: Pick<
    Order,
    'items' | 'happyHourActiveAtOrder' | 'discountType' | 'customDiscountAmount' | 'tipAmount' | 'status' | 'totalsSnapshot'
  >,
  hh: HappyHourConfig,
  taxRate: number,
  liveHappyHourOverride?: boolean
): OrderTotals {
  if (order.status === 'paid' && order.totalsSnapshot) {
    return order.totalsSnapshot;
  }

  const hhApplies =
    liveHappyHourOverride !== undefined
      ? liveHappyHourOverride || order.discountType === 'happy_hour'
      : order.happyHourActiveAtOrder || order.discountType === 'happy_hour';

  let grossSubtotal = 0;
  let eligibleSubtotal = 0;
  let itemCount = 0;

  for (const item of order.items) {
    const lineGross = item.unitPrice * item.quantity;
    grossSubtotal += lineGross;
    itemCount += item.quantity;
    if (item.happyHourEligible || hh.categories.includes(item.category)) {
      eligibleSubtotal += lineGross;
    }
  }

  const happyHourDiscount = hhApplies
    ? round2(eligibleSubtotal * (hh.discountPercent / 100))
    : 0;

  const afterHH = Math.max(0, grossSubtotal - happyHourDiscount);

  let otherDiscount = 0;
  if (order.discountType === 'industry_10') {
    otherDiscount = round2(afterHH * 0.1);
  } else if (order.discountType === 'courtesy_15') {
    otherDiscount = round2(afterHH * 0.15);
  } else if (order.discountType === 'comp_full') {
    otherDiscount = afterHH;
  }

  if (order.customDiscountAmount > 0) {
    otherDiscount = Math.min(afterHH, round2(otherDiscount + order.customDiscountAmount));
  }

  const totalDiscount = Math.min(grossSubtotal, round2(happyHourDiscount + otherDiscount));
  const netSubtotal = Math.max(0, round2(grossSubtotal - totalDiscount));
  const taxAmount = round2(netSubtotal * taxRate);
  const tipAmount = round2(Math.max(0, order.tipAmount || 0));
  const grandTotal = round2(netSubtotal + taxAmount + tipAmount);

  return {
    grossSubtotal: round2(grossSubtotal),
    happyHourDiscount,
    otherDiscount: round2(otherDiscount),
    totalDiscount,
    netSubtotal,
    taxAmount,
    tipAmount,
    grandTotal,
    itemCount,
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const TABLE_OPTIONS = [
  'Table 1',
  'Table 2',
  'Table 3',
  'Table 4',
  'Table 5',
  'Table 6',
  'Table 7',
  'Table 8',
  'Table 9',
  'Table 10',
  'Bar 1',
  'Bar 2',
  'Bar 3',
  'Bar 4',
  'Takeout',
];

export const DISCOUNT_LABELS: Record<Order['discountType'], string> = {
  none: 'No extra discount',
  happy_hour: 'Happy Hour pricing',
  industry_10: '10% industry',
  courtesy_15: '15% courtesy',
  comp_full: 'Full table comp',
};

export function csvEscape(value: string | number | undefined | null): string {
  const s = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
