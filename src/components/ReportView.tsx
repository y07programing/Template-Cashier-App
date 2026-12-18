import { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, X } from 'lucide-react';
import type { Dish, DishCategory, HappyHourConfig, Order } from '../types';
import {
  calculateOrderTotals,
  csvEscape,
  formatClockTime,
  formatCurrency,
  formatDisplayDate,
} from '../utils/format';

interface ReportViewProps {
  restaurantName: string;
  businessDate: string;
  orders: Order[];
  dishes: Dish[];
  happyHour: HappyHourConfig;
  taxRate: number;
  shiftNote: string;
  onUpdateShiftNote: (note: string) => void;
  onStartNewDay: () => void;
  onResetSampleData: () => void;
}

export function ReportView({
  restaurantName,
  businessDate,
  orders,
  dishes,
  happyHour,
  taxRate,
  shiftNote,
  onUpdateShiftNote,
  onStartNewDay,
  onResetSampleData,
}: ReportViewProps) {
  const [confirmNewDay, setConfirmNewDay] = useState(false);

  const report = useMemo(() => {
    const paidOrders = orders
      .filter((o) => o.status === 'paid')
      .sort((a, b) => (a.paidAt || a.createdAt).localeCompare(b.paidAt || b.createdAt));

    const openOrders = orders.filter((o) => o.status !== 'paid');

    let grossSales = 0;
    let happyHourDiscounts = 0;
    let otherDiscounts = 0;
    let netSales = 0;
    let taxCollected = 0;
    let tipsCollected = 0;
    let grandTotalCollected = 0;
    let coversServed = 0;

    let cardCollected = 0;
    let cashCollected = 0;
    let splitOrderCount = 0;
    let cardOrderCount = 0;
    let cashOrderCount = 0;

    const categorySales: Record<DishCategory, { qty: number; revenue: number }> = {
      Starters: { qty: 0, revenue: 0 },
      Mains: { qty: 0, revenue: 0 },
      Sides: { qty: 0, revenue: 0 },
      Drinks: { qty: 0, revenue: 0 },
      Desserts: { qty: 0, revenue: 0 },
    };

    const dishMap: Record<string, { name: string; category: DishCategory; qty: number; revenue: number }> = {};

    const resolvedPaid = paidOrders.map((ord) => {
      const totals = calculateOrderTotals(ord, happyHour, taxRate);
      grossSales += totals.grossSubtotal;
      happyHourDiscounts += totals.happyHourDiscount;
      otherDiscounts += totals.otherDiscount;
      netSales += totals.netSubtotal;
      taxCollected += totals.taxAmount;
      tipsCollected += totals.tipAmount;
      grandTotalCollected += totals.grandTotal;
      coversServed += ord.covers;

      if (ord.paymentMethod === 'cash') {
        cashCollected += totals.grandTotal;
        cashOrderCount += 1;
      } else if (ord.paymentMethod === 'split' && ord.splitDetails) {
        cardCollected += ord.splitDetails.cardAmount;
        cashCollected += ord.splitDetails.cashAmount;
        splitOrderCount += 1;
      } else {
        cardCollected += totals.grandTotal;
        cardOrderCount += 1;
      }

      for (const item of ord.items) {
        const lineGross = item.unitPrice * item.quantity;
        if (categorySales[item.category]) {
          categorySales[item.category].qty += item.quantity;
          categorySales[item.category].revenue += lineGross;
        }
        if (!dishMap[item.dishId]) {
          dishMap[item.dishId] = {
            name: item.name,
            category: item.category,
            qty: 0,
            revenue: 0,
          };
        }
        dishMap[item.dishId].qty += item.quantity;
        dishMap[item.dishId].revenue += lineGross;
      }

      return { order: ord, totals };
    });

    const openValue = openOrders.reduce(
      (sum, ord) => sum + calculateOrderTotals(ord, happyHour, taxRate, happyHour.active).grandTotal,
      0
    );

    const topDishes = Object.values(dishMap).sort((a, b) => b.revenue - a.revenue);
    const avgCheck = paidOrders.length > 0 ? netSales / paidOrders.length : 0;
    const avgTipPct = netSales > 0 ? (tipsCollected / netSales) * 100 : 0;

    return {
      resolvedPaid,
      openOrdersCount: openOrders.length,
      openValue,
      orderCount: paidOrders.length,
      coversServed,
      grossSales,
      happyHourDiscounts,
      otherDiscounts,
      totalDiscounts: happyHourDiscounts + otherDiscounts,
      netSales,
      taxCollected,
      tipsCollected,
      grandTotalCollected,
      avgCheck,
      avgTipPct,
      cardCollected,
      cashCollected,
      cardOrderCount,
      cashOrderCount,
      splitOrderCount,
      categorySales,
      topDishes,
    };
  }, [orders, happyHour, taxRate]);

  const soldOutDishes = useMemo(() => dishes.filter((d) => d.soldOut), [dishes]);

  const handleExportCsv = () => {
    const header = [
      'Ticket',
      'Table',
      'Covers',
      'Paid At',
      'Payment Method',
      'Gross Subtotal',
      'Discounts',
      'Net Sales',
      'Tax',
      'Tip',
      'Total',
    ];
    const rows = report.resolvedPaid.map(({ order, totals }) => [
      `#${order.ticketNumber}`,
      order.tableLabel,
      order.covers,
      formatClockTime(order.paidAt),
      order.paymentMethod || 'card',
      totals.grossSubtotal.toFixed(2),
      totals.totalDiscount.toFixed(2),
      totals.netSubtotal.toFixed(2),
      totals.taxAmount.toFixed(2),
      totals.tipAmount.toFixed(2),
      totals.grandTotal.toFixed(2),
    ]);

    const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `linden-table-eod-${businessDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const tenderDenom = report.grandTotalCollected > 0 ? report.grandTotalCollected : 1;
  const cardShare = Math.round((report.cardCollected / tenderDenom) * 100);
  const cashShare = Math.round((report.cashCollected / tenderDenom) * 100);

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pb-24 pt-5 sm:px-6 lg:pb-14">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-ink-muted">
            {formatDisplayDate(businessDate)} · Saved locally in this browser
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            End-of-day report
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={report.orderCount === 0}
            className="tap-target flex min-h-[44px] items-center gap-2 rounded-xl border border-hairline-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setConfirmNewDay(true)}
            className="tap-target flex min-h-[44px] items-center gap-2 rounded-xl border border-hairline bg-surface px-4 text-sm font-medium text-ink-secondary hover:bg-parchment hover:text-ink whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Start new day
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="tap-target flex min-h-[44px] items-center gap-2 rounded-xl bg-sage px-5 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Print report
          </button>
        </div>
      </div>

      {/* Printable Z-Report Sheet */}
      <article className="print-surface rounded-2xl border border-hairline bg-surface p-6 sm:p-10">
        {/* Sheet Header */}
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-ink/15 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-wide text-ink-muted">
              Daily Closeout Ledger
            </p>
            <h2 className="mt-1 font-display text-3xl font-medium tracking-tight text-ink">
              {restaurantName}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Business date: {formatDisplayDate(businessDate)}
            </p>
          </div>
          <div className="text-sm text-ink-secondary sm:text-right">
            <p>
              Closed checks:{' '}
              <span className="font-mono font-semibold tabular-nums text-ink">
                {report.orderCount}
              </span>
            </p>
            <p>
              Covers served:{' '}
              <span className="font-mono font-semibold tabular-nums text-ink">
                {report.coversServed}
              </span>
            </p>
            {report.openOrdersCount > 0 && (
              <p className="text-brass">
                Unpaid open tabs: {report.openOrdersCount} ({formatCurrency(report.openValue)})
              </p>
            )}
          </div>
        </header>

        {/* Primary Figures Grid */}
        <section className="print-break-inside-avoid mb-8 grid grid-cols-2 gap-6 border-b border-hairline pb-8 sm:grid-cols-4">
          <div>
            <p className="text-xs text-ink-muted">Net sales</p>
            <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
              {formatCurrency(report.netSales)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Avg check {formatCurrency(report.avgCheck)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Total collected</p>
            <p className="mt-1 font-display text-3xl font-medium tabular-nums text-sage">
              {formatCurrency(report.grandTotalCollected)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Includes tax &amp; tips
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Discounts applied</p>
            <p className="mt-1 font-display text-3xl font-medium tabular-nums text-brass">
              {formatCurrency(report.totalDiscounts)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Happy Hour {formatCurrency(report.happyHourDiscounts)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Tips collected</p>
            <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
              {formatCurrency(report.tipsCollected)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {report.avgTipPct.toFixed(1)}% of net sales
            </p>
          </div>
        </section>

        {/* Two-column Revenue & Tender Ledger */}
        <section className="print-break-inside-avoid mb-8 grid grid-cols-1 gap-8 border-b border-hairline pb-8 md:grid-cols-2">
          <div>
            <h3 className="mb-4 font-display text-xl font-medium text-ink">
              Sales summary
            </h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Gross food &amp; drink sales</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatCurrency(report.grossSales)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Happy Hour discounts</dt>
                <dd className="font-mono tabular-nums text-brass">
                  −{formatCurrency(report.happyHourDiscounts)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Other comps &amp; discounts</dt>
                <dd className="font-mono tabular-nums text-brass">
                  −{formatCurrency(report.otherDiscounts)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2 font-medium">
                <dt className="text-ink">Net sales</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatCurrency(report.netSales)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Sales tax ({(taxRate * 100).toFixed(1)}%)</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatCurrency(report.taxCollected)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-secondary">Guest tips</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatCurrency(report.tipsCollected)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-ink/20 pt-2.5 text-base font-semibold">
                <dt className="text-ink">Total tendered</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatCurrency(report.grandTotalCollected)}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="mb-4 font-display text-xl font-medium text-ink">
              Payment tenders
            </h3>
            <div className="space-y-4 text-sm">
              <div>
                <div className="mb-1.5 flex justify-between">
                  <span className="text-ink-secondary">
                    Card ({report.cardOrderCount} direct, {report.splitOrderCount} split)
                  </span>
                  <span className="font-mono font-medium tabular-nums text-ink">
                    {formatCurrency(report.cardCollected)} ({cardShare}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-parchment">
                  <div
                    className="h-full bg-sage"
                    style={{ width: `${Math.min(100, cardShare)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex justify-between">
                  <span className="text-ink-secondary">
                    Cash drawer ({report.cashOrderCount} direct, {report.splitOrderCount} split)
                  </span>
                  <span className="font-mono font-medium tabular-nums text-ink">
                    {formatCurrency(report.cashCollected)} ({cashShare}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-parchment">
                  <div
                    className="h-full bg-brass"
                    style={{ width: `${Math.min(100, cashShare)}%` }}
                  />
                </div>
              </div>

              <div className="pt-2">
                <h4 className="mb-2.5 text-xs font-medium text-ink-muted">
                  Sales by category (gross)
                </h4>
                <div className="space-y-1.5">
                  {(Object.keys(report.categorySales) as DishCategory[]).map((cat) => {
                    const entry = report.categorySales[cat];
                    return (
                      <div key={cat} className="flex justify-between text-xs">
                        <span className="text-ink-secondary">
                          {cat}{' '}
                          <span className="font-mono tabular-nums text-ink-muted">
                            ({entry.qty})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-ink">
                          {formatCurrency(entry.revenue)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Top Selling Dishes */}
        <section className="print-break-inside-avoid mb-8 border-b border-hairline pb-8">
          <h3 className="mb-4 font-display text-xl font-medium text-ink">
            Dish breakdown
          </h3>
          {report.topDishes.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No completed orders recorded yet for this business day.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-hairline text-xs text-ink-muted">
                    <th className="py-2 pr-4 font-medium">Dish</th>
                    <th className="py-2 pr-4 font-medium">Category</th>
                    <th className="py-2 pr-4 text-right font-medium">Sold</th>
                    <th className="py-2 text-right font-medium">Gross</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {report.topDishes.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 pr-4 font-medium text-ink">{row.name}</td>
                      <td className="py-2.5 pr-4 text-ink-secondary">{row.category}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-ink">
                        {row.qty}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-ink">
                        {formatCurrency(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Closed Checks Ledger */}
        {report.resolvedPaid.length > 0 && (
          <section className="print-break-inside-avoid mb-8 border-b border-hairline pb-8">
            <h3 className="mb-4 font-display text-xl font-medium text-ink">
              Closed checks
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-hairline text-xs text-ink-muted">
                    <th className="py-2 pr-3 font-medium">Ticket</th>
                    <th className="py-2 pr-3 font-medium">Table</th>
                    <th className="py-2 pr-3 font-medium">Closed</th>
                    <th className="py-2 pr-3 font-medium">Method</th>
                    <th className="py-2 pr-3 text-right font-medium">Discount</th>
                    <th className="py-2 pr-3 text-right font-medium">Tip</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {report.resolvedPaid.map(({ order, totals }) => (
                    <tr key={order.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs tabular-nums text-ink">
                        #{order.ticketNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-ink">{order.tableLabel}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs tabular-nums text-ink-secondary">
                        {formatClockTime(order.paidAt)}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-ink-secondary">
                        {order.paymentMethod || 'card'}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-brass">
                        {totals.totalDiscount > 0
                          ? `−${formatCurrency(totals.totalDiscount)}`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-ink-secondary">
                        {formatCurrency(totals.tipAmount)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-medium tabular-nums text-ink">
                        {formatCurrency(totals.grandTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Shift Handoff Notes & Sold-Out Items */}
        <section className="print-break-inside-avoid grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-2 font-display text-lg font-medium text-ink">
              Shift handoff notes
            </h3>
            <textarea
              rows={3}
              value={shiftNote}
              onChange={(e) => onUpdateShiftNote(e.target.value)}
              placeholder="Record cash drawer variance, prep shortages, or guest notes for tomorrow..."
              className="no-print w-full rounded-xl border border-hairline bg-canvas p-3 text-sm text-ink focus:border-sage focus:outline-none"
            />
            <p className="print-only hidden whitespace-pre-wrap text-sm leading-relaxed text-ink">
              {shiftNote || 'No shift notes recorded.'}
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-display text-lg font-medium text-ink">
              Items marked sold out
            </h3>
            {soldOutDishes.length === 0 ? (
              <p className="text-sm text-ink-secondary">All menu dishes currently available.</p>
            ) : (
              <ul className="space-y-1 text-sm text-ink-secondary">
                {soldOutDishes.map((d) => (
                  <li key={d.id}>
                    {d.name} <span className="text-ink-muted">· {d.category}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <footer className="mt-8 border-t border-hairline pt-4 text-xs text-ink-muted">
          Manager signature: ___________________________________ &nbsp;&nbsp;&nbsp; Printed{' '}
          {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </footer>
      </article>

      {/* Start New Day Confirmation Modal */}
      {confirmNewDay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Start new business day"
        >
          <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                Start a new day?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmNewDay(false)}
                aria-label="Close confirmation"
                className="tap-target flex h-9 w-9 items-center justify-center rounded-lg bg-canvas text-ink-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-ink-secondary">
              This clears today’s closed checks and open tickets from the browser so you can begin a fresh shift. Your menu dishes and prices stay saved. Consider exporting CSV or printing the report first.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onStartNewDay();
                  setConfirmNewDay(false);
                }}
                className="tap-target min-h-[48px] w-full rounded-xl bg-burgundy text-sm font-medium text-[#FAF8F4] hover:bg-burgundy/90"
              >
                Clear orders &amp; start fresh shift
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmNewDay(false);
                }}
                className="tap-target min-h-[44px] w-full rounded-xl border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-parchment"
              >
                Restore sample demo shift
              </button>
              <button
                type="button"
                onClick={() => setConfirmNewDay(false)}
                className="tap-target min-h-[42px] w-full rounded-xl text-sm text-ink-secondary hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
