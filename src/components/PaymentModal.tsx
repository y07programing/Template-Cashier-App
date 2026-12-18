import { useMemo, useState } from 'react';
import { Banknote, Check, CreditCard, Printer, Split, X } from 'lucide-react';
import type { HappyHourConfig, Order, PaymentMethod } from '../types';
import {
  calculateOrderTotals,
  formatClockTime,
  formatCurrency,
  round2,
} from '../utils/format';

interface PaymentModalProps {
  order: Order;
  happyHour: HappyHourConfig;
  taxRate: number;
  restaurantName: string;
  onClose: () => void;
  onCompletePayment: (payload: {
    orderId: string;
    paymentMethod: PaymentMethod;
    tipAmount: number;
    amountTendered?: number;
    splitDetails?: { cardAmount: number; cashAmount: number };
    printAfter: boolean;
  }) => void;
}

const TIP_PRESETS = [
  { label: 'No tip', pct: 0 },
  { label: '15%', pct: 0.15 },
  { label: '18%', pct: 0.18 },
  { label: '20%', pct: 0.2 },
  { label: '25%', pct: 0.25 },
];

export function PaymentModal({
  order,
  happyHour,
  taxRate,
  restaurantName,
  onClose,
  onCompletePayment,
}: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [selectedTipPct, setSelectedTipPct] = useState<number | null>(0.18);
  const [customTipStr, setCustomTipStr] = useState('');
  const [tenderedStr, setTenderedStr] = useState('');
  const [splitCardStr, setSplitCardStr] = useState('');
  const [completed, setCompleted] = useState(false);
  const [completedSnap, setCompletedSnap] = useState<{
    grandTotal: number;
    tipAmount: number;
    method: PaymentMethod;
    changeDue: number;
    paidAt: string;
  } | null>(null);

  const baseTotals = useMemo(
    () =>
      calculateOrderTotals(
        { ...order, tipAmount: 0 },
        happyHour,
        taxRate,
        happyHour.active
      ),
    [order, happyHour, taxRate]
  );

  const tipAmount = useMemo(() => {
    if (selectedTipPct !== null) {
      return round2(baseTotals.netSubtotal * selectedTipPct);
    }
    const parsed = parseFloat(customTipStr);
    return Number.isFinite(parsed) && parsed > 0 ? round2(parsed) : 0;
  }, [selectedTipPct, customTipStr, baseTotals.netSubtotal]);

  const grandTotal = round2(baseTotals.netSubtotal + baseTotals.taxAmount + tipAmount);

  const tenderedNum = useMemo(() => {
    if (!tenderedStr.trim()) return grandTotal;
    const n = parseFloat(tenderedStr);
    return Number.isFinite(n) ? round2(n) : 0;
  }, [tenderedStr, grandTotal]);

  const changeDue = method === 'cash' ? Math.max(0, round2(tenderedNum - grandTotal)) : 0;
  const cashInsufficient = method === 'cash' && tenderedNum + 0.001 < grandTotal;

  const splitCardNum = useMemo(() => {
    if (!splitCardStr.trim()) return round2(grandTotal / 2);
    const n = parseFloat(splitCardStr);
    if (!Number.isFinite(n)) return 0;
    return Math.min(grandTotal, Math.max(0, round2(n)));
  }, [splitCardStr, grandTotal]);

  const splitCashNum = round2(Math.max(0, grandTotal - splitCardNum));

  const quickCashAmounts = useMemo(() => {
    const candidates = [grandTotal, 20, 40, 50, 100, Math.ceil(grandTotal / 10) * 10];
    const unique = Array.from(new Set(candidates.filter((v) => v >= grandTotal - 0.001)))
      .sort((a, b) => a - b)
      .slice(0, 4);
    return unique;
  }, [grandTotal]);

  const handleConfirm = (printAfter: boolean) => {
    if (cashInsufficient) return;
    const paidAt = new Date().toISOString();
    onCompletePayment({
      orderId: order.id,
      paymentMethod: method,
      tipAmount,
      amountTendered: method === 'cash' ? tenderedNum : undefined,
      splitDetails:
        method === 'split'
          ? { cardAmount: splitCardNum, cashAmount: splitCashNum }
          : undefined,
      printAfter,
    });
    setCompletedSnap({
      grandTotal,
      tipAmount,
      method,
      changeDue,
      paidAt,
    });
    setCompleted(true);
    if (printAfter) {
      window.setTimeout(() => {
        window.print();
      }, 120);
    }
  };

  if (completed && completedSnap) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label="Payment complete"
      >
        <div className="print-surface w-full max-w-md rounded-2xl border border-hairline bg-surface p-7 shadow-xl">
          <div className="no-print mb-6 flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sage-soft text-sage">
              <Check className="h-7 w-7 stroke-[2.2]" />
            </div>
            <h2 className="font-display text-3xl font-medium tracking-tight text-ink">
              Payment received
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Ticket #{order.ticketNumber} · {order.tableLabel} · {formatClockTime(completedSnap.paidAt)}
            </p>
          </div>

          <div className="rounded-xl bg-canvas p-5 text-sm">
            <div className="mb-3 border-b border-hairline pb-3 text-center">
              <p className="font-display text-lg font-medium text-ink">{restaurantName}</p>
              <p className="text-xs text-ink-muted">
                Ticket #{order.ticketNumber} · {order.tableLabel}
              </p>
            </div>

            <div className="space-y-1.5 border-b border-hairline pb-3">
              {order.items.map((item) => (
                <div key={item.lineId} className="flex justify-between gap-4">
                  <span className="text-ink-secondary">
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-mono tabular-nums text-ink">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1.5">
              {baseTotals.totalDiscount > 0 && (
                <div className="flex justify-between text-brass">
                  <span>Discounts</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(baseTotals.totalDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-ink-secondary">
                <span>Tax</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(baseTotals.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Tip</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(completedSnap.tipAmount)}
                </span>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2.5 text-base font-semibold text-ink">
                <span>Total ({completedSnap.method})</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(completedSnap.grandTotal)}
                </span>
              </div>
              {completedSnap.method === 'cash' && completedSnap.changeDue > 0 && (
                <div className="flex justify-between text-sage">
                  <span>Change due</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatCurrency(completedSnap.changeDue)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="no-print mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="tap-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment"
            >
              <Printer className="h-4 w-4" />
              Print receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tap-target flex min-h-[48px] items-center justify-center rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Take payment"
    >
      <div className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-hairline bg-surface p-6 shadow-2xl sm:rounded-2xl sm:p-7 quiet-scroll">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <p className="text-xs font-medium text-ink-muted">
              Ticket #{order.ticketNumber} · {order.tableLabel} · {order.covers} guests
            </p>
            <h2 className="mt-0.5 font-display text-3xl font-medium tracking-tight text-ink">
              Take payment
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="tap-target flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-secondary hover:bg-parchment hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary figure */}
        <div className="mb-6 flex items-end justify-between rounded-xl bg-canvas px-5 py-4">
          <div className="space-y-0.5 text-sm text-ink-secondary">
            <div>
              Subtotal{' '}
              <span className="font-mono tabular-nums text-ink">
                {formatCurrency(baseTotals.netSubtotal)}
              </span>
              {baseTotals.totalDiscount > 0 && (
                <span className="ml-2 text-brass">
                  (saved {formatCurrency(baseTotals.totalDiscount)})
                </span>
              )}
            </div>
            <div>
              Tax ({(taxRate * 100).toFixed(1)}%){' '}
              <span className="font-mono tabular-nums text-ink">
                {formatCurrency(baseTotals.taxAmount)}
              </span>
              {' · '}Tip{' '}
              <span className="font-mono tabular-nums text-ink">
                {formatCurrency(tipAmount)}
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-ink-muted">Amount due</p>
            <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-ink">
              {formatCurrency(grandTotal)}
            </p>
          </div>
        </div>

        {/* Tip Selection */}
        <div className="mb-6">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-sm font-medium text-ink">Add tip</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              On {formatCurrency(baseTotals.netSubtotal)} subtotal
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {TIP_PRESETS.map((preset) => {
              const active = selectedTipPct === preset.pct;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setSelectedTipPct(preset.pct);
                    setCustomTipStr('');
                  }}
                  className={`tap-target flex min-h-[52px] flex-col items-center justify-center rounded-xl border text-sm font-medium ${
                    active
                      ? 'border-sage bg-sage text-[#FAF8F4]'
                      : 'border-hairline bg-canvas text-ink hover:bg-parchment'
                  }`}
                >
                  <span className="whitespace-nowrap">{preset.label}</span>
                  {preset.pct > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#E3EBE6]' : 'text-ink-muted'
                      }`}
                    >
                      {formatCurrency(baseTotals.netSubtotal * preset.pct)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <label htmlFor="custom-tip-input" className="text-xs text-ink-muted whitespace-nowrap">
              Custom tip ($)
            </label>
            <input
              id="custom-tip-input"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={customTipStr}
              onChange={(e) => {
                setCustomTipStr(e.target.value);
                setSelectedTipPct(null);
              }}
              className="h-11 w-32 rounded-xl border border-hairline bg-surface px-3 font-mono text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
            />
          </div>
        </div>

        {/* Payment Method */}
        <div className="mb-6">
          <span className="mb-2.5 block text-sm font-medium text-ink">Payment method</span>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { key: 'card', label: 'Card', icon: CreditCard },
                { key: 'cash', label: 'Cash', icon: Banknote },
                { key: 'split', label: 'Split', icon: Split },
              ] as const
            ).map(({ key, label, icon: Icon }) => {
              const active = method === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMethod(key)}
                  className={`tap-target flex min-h-[54px] items-center justify-center gap-2 rounded-xl border text-sm font-medium ${
                    active
                      ? 'border-ink bg-ink text-[#FAF8F4]'
                      : 'border-hairline bg-canvas text-ink hover:bg-parchment'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cash Tendered */}
        {method === 'cash' && (
          <div className="mb-6 rounded-xl border border-hairline bg-canvas p-4">
            <div className="mb-3 flex items-center justify-between">
              <label htmlFor="cash-tendered-input" className="text-sm font-medium text-ink">
                Cash tendered
              </label>
              <span className="text-xs text-ink-muted">Tap preset or enter amount</span>
            </div>
            <div className="mb-3 grid grid-cols-4 gap-2">
              {quickCashAmounts.map((amt) => {
                const isExact = Math.abs(amt - grandTotal) < 0.005;
                const active = Math.abs(tenderedNum - amt) < 0.005;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTenderedStr(amt.toFixed(2))}
                    className={`tap-target min-h-[44px] rounded-lg border px-2 font-mono text-sm tabular-nums ${
                      active
                        ? 'border-sage bg-sage-soft font-semibold text-sage'
                        : 'border-hairline bg-surface text-ink hover:bg-parchment'
                    }`}
                  >
                    {isExact ? 'Exact' : formatCurrency(amt)}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-4">
              <input
                id="cash-tendered-input"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder={grandTotal.toFixed(2)}
                value={tenderedStr}
                onChange={(e) => setTenderedStr(e.target.value)}
                className="h-12 w-40 rounded-xl border border-hairline bg-surface px-3.5 font-mono text-base tabular-nums text-ink focus:border-sage focus:outline-none"
              />
              <div className="text-right">
                <p className="text-xs text-ink-muted">
                  {cashInsufficient ? 'Short by' : 'Change due'}
                </p>
                <p
                  className={`font-mono text-xl font-semibold tabular-nums ${
                    cashInsufficient ? 'text-burgundy' : 'text-sage'
                  }`}
                >
                  {formatCurrency(
                    cashInsufficient ? grandTotal - tenderedNum : changeDue
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Split Payment */}
        {method === 'split' && (
          <div className="mb-6 rounded-xl border border-hairline bg-canvas p-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="split-card" className="mb-1.5 block text-xs text-ink-muted">
                  Card portion ($)
                </label>
                <input
                  id="split-card"
                  type="number"
                  min="0"
                  max={grandTotal}
                  step="0.01"
                  inputMode="decimal"
                  placeholder={(grandTotal / 2).toFixed(2)}
                  value={splitCardStr}
                  onChange={(e) => setSplitCardStr(e.target.value)}
                  className="h-12 w-full rounded-xl border border-hairline bg-surface px-3 font-mono text-base tabular-nums text-ink focus:border-sage focus:outline-none"
                />
              </div>
              <div>
                <span className="mb-1.5 block text-xs text-ink-muted">Cash portion</span>
                <div className="flex h-12 items-center rounded-xl border border-hairline bg-parchment/70 px-3 font-mono text-base font-medium tabular-nums text-ink">
                  {formatCurrency(splitCashNum)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Primary Confirm Buttons */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={cashInsufficient}
            onClick={() => handleConfirm(true)}
            className="tap-target flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Printer className="h-4 w-4" />
            Charge &amp; print
          </button>
          <button
            type="button"
            disabled={cashInsufficient}
            onClick={() => handleConfirm(false)}
            className="tap-target flex min-h-[54px] items-center justify-center rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            Complete · {formatCurrency(grandTotal)}
          </button>
        </div>
      </div>
    </div>
  );
}
