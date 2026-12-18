import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Clock, RotateCcw } from 'lucide-react';
import type { KitchenStatus, Order } from '../types';
import { formatClockTime, formatElapsed, minutesSince } from '../utils/format';

type KdsFilter = 'active' | 'open' | 'preparing' | 'ready' | 'completed';

interface KitchenViewProps {
  orders: Order[];
  onToggleKitchenItem: (orderId: string, lineId: string) => void;
  onUpdateKitchenStatus: (orderId: string, next: KitchenStatus) => void;
  onOpenInRegister: (orderId: string) => void;
}

const STATUS_LABELS: Record<KitchenStatus, string> = {
  open: 'New ticket',
  preparing: 'Preparing',
  ready: 'Ready to run',
  completed: 'Completed',
};

export function KitchenView({
  orders,
  onToggleKitchenItem,
  onUpdateKitchenStatus,
  onOpenInRegister,
}: KitchenViewProps) {
  const [filter, setFilter] = useState<KdsFilter>('active');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const kitchenOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'sent' || (o.status === 'paid' && o.sentAt))
        .sort((a, b) => {
          const tA = new Date(a.sentAt || a.createdAt).getTime();
          const tB = new Date(b.sentAt || b.createdAt).getTime();
          return tA - tB;
        }),
    [orders]
  );

  const counts = useMemo(() => {
    const open = kitchenOrders.filter((o) => o.kitchenStatus === 'open').length;
    const preparing = kitchenOrders.filter((o) => o.kitchenStatus === 'preparing').length;
    const ready = kitchenOrders.filter((o) => o.kitchenStatus === 'ready').length;
    const completed = kitchenOrders.filter((o) => o.kitchenStatus === 'completed').length;
    return { active: open + preparing + ready, open, preparing, ready, completed };
  }, [kitchenOrders]);

  const visibleOrders = useMemo(() => {
    if (filter === 'active') {
      return kitchenOrders.filter((o) => o.kitchenStatus !== 'completed');
    }
    return kitchenOrders.filter((o) => o.kitchenStatus === filter);
  }, [kitchenOrders, filter]);

  const avgActiveWait = useMemo(() => {
    const active = kitchenOrders.filter((o) => o.kitchenStatus !== 'completed');
    if (active.length === 0) return 0;
    const sum = active.reduce((acc, o) => acc + minutesSince(o.sentAt || o.createdAt, nowMs), 0);
    return Math.round(sum / active.length);
  }, [kitchenOrders, nowMs]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:pb-12">
      {/* Header & Summary */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs text-ink-muted">Tap individual dishes to mark them plated</p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Kitchen display
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary">
          <div>
            Open tickets{' '}
            <span className="font-mono font-semibold tabular-nums text-ink">
              {counts.active}
            </span>
          </div>
          <span aria-hidden="true" className="text-hairline-strong">
            ·
          </span>
          <div>
            Ready to run{' '}
            <span className="font-mono font-semibold tabular-nums text-sage">
              {counts.ready}
            </span>
          </div>
          <span aria-hidden="true" className="text-hairline-strong">
            ·
          </span>
          <div>
            Avg ticket time{' '}
            <span className="font-mono font-semibold tabular-nums text-ink">
              {avgActiveWait} min
            </span>
          </div>
        </div>
      </div>

      {/* Filter Segmented Tabs */}
      <div
        className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-1 quiet-scroll"
        role="tablist"
        aria-label="Kitchen ticket status filter"
      >
        {(
          [
            { key: 'active', label: 'All open', count: counts.active },
            { key: 'open', label: 'New', count: counts.open },
            { key: 'preparing', label: 'Preparing', count: counts.preparing },
            { key: 'ready', label: 'Ready', count: counts.ready },
            { key: 'completed', label: 'Completed', count: counts.completed },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.key)}
              className={`tap-target flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-medium ${
                active
                  ? 'bg-ink text-[#FAF8F4]'
                  : 'bg-parchment/80 text-ink-secondary hover:bg-linen hover:text-ink'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  active ? 'text-[#DCD7CC]' : 'text-ink-muted'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ticket Grid */}
      {visibleOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-hairline bg-surface py-20 text-center">
          <p className="font-display text-2xl text-ink">The rail is clear</p>
          <p className="mt-1.5 max-w-sm text-sm text-ink-secondary">
            {filter === 'completed'
              ? 'Completed tickets from today’s service will appear here.'
              : 'Send an order from the Register to populate the kitchen ticket rail.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((order) => {
            const refIso = order.sentAt || order.createdAt;
            const mins = minutesSince(refIso, nowMs);
            const isOverdue = order.kitchenStatus !== 'completed' && order.kitchenStatus !== 'ready' && mins >= 18;
            const isAttention = order.kitchenStatus !== 'completed' && order.kitchenStatus !== 'ready' && mins >= 10 && mins < 18;
            const platedCount = order.items.filter((i) => i.doneInKitchen).length;
            const allPlated = order.items.length > 0 && platedCount === order.items.length;

            const timerColorClass =
              order.kitchenStatus === 'ready'
                ? 'text-sage'
                : isOverdue
                  ? 'text-burgundy'
                  : isAttention
                    ? 'text-brass'
                    : 'text-ink-secondary';

            return (
              <article
                key={order.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-surface ${
                  order.kitchenStatus === 'ready'
                    ? 'border-sage/50'
                    : isOverdue
                      ? 'border-burgundy/45'
                      : isAttention
                        ? 'border-brass/45'
                        : 'border-hairline'
                }`}
              >
                {/* Ticket Top Strip */}
                <div
                  className={`flex items-start justify-between gap-3 border-b border-hairline px-5 py-4 ${
                    order.kitchenStatus === 'ready'
                      ? 'bg-sage-soft/55'
                      : isOverdue
                        ? 'bg-burgundy-soft/55'
                        : isAttention
                          ? 'bg-brass-soft/55'
                          : 'bg-canvas/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <span className="font-mono font-medium tabular-nums text-ink">
                        #{order.ticketNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{STATUS_LABELS[order.kitchenStatus]}</span>
                    </div>
                    <h2 className="mt-0.5 font-display text-2xl font-medium text-ink">
                      {order.tableLabel}
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {order.covers} guests · Fired {formatClockTime(refIso)}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className={`flex items-center justify-end gap-1 font-mono text-lg font-semibold tabular-nums ${timerColorClass}`}>
                      <Clock className="h-4 w-4" />
                      {order.kitchenStatus === 'completed'
                        ? formatClockTime(order.completedAt || order.paidAt)
                        : formatElapsed(refIso, nowMs)}
                    </div>
                    {isOverdue && (
                      <p className="mt-0.5 text-xs font-medium text-burgundy">Overdue</p>
                    )}
                    {isAttention && (
                      <p className="mt-0.5 text-xs font-medium text-brass">Attention</p>
                    )}
                    {order.kitchenStatus === 'ready' && (
                      <p className="mt-0.5 text-xs font-medium text-sage">All up</p>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="flex-1 divide-y divide-hairline px-5 py-2">
                  {order.items.map((item) => {
                    const done = Boolean(item.doneInKitchen);
                    return (
                      <button
                        key={item.lineId}
                        type="button"
                        onClick={() => onToggleKitchenItem(order.id, item.lineId)}
                        className="tap-target flex min-h-[54px] w-full items-start gap-3 py-3 text-left hover:bg-canvas/40"
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                            done
                              ? 'border-sage bg-sage text-[#FAF8F4]'
                              : 'border-hairline-strong bg-surface'
                          }`}
                        >
                          {done && <Check className="h-4 w-4 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium leading-snug ${
                              done ? 'text-ink-muted line-through' : 'text-ink'
                            }`}
                          >
                            <span className="mr-2 font-mono font-semibold tabular-nums">
                              {item.quantity}×
                            </span>
                            {item.name}
                          </p>
                          {item.note && (
                            <p
                              className={`mt-0.5 text-xs italic ${
                                done ? 'text-ink-muted' : 'text-brass'
                              }`}
                            >
                              {item.note}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-xs text-ink-muted">
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Ticket Order Note */}
                {order.orderNote && (
                  <div className="mx-5 mb-3 rounded-xl bg-brass-soft/65 px-3.5 py-2.5 text-xs text-ink">
                    <span className="font-medium text-brass">Note: </span>
                    {order.orderNote}
                  </div>
                )}

                {/* Progress & Actions */}
                <div className="border-t border-hairline bg-canvas/50 px-5 py-3.5">
                  <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
                    <span className="tabular-nums">
                      {platedCount} of {order.items.length} items plated
                      {allPlated ? ' · Ready' : ''}
                    </span>
                    {order.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => onOpenInRegister(order.id)}
                        className="font-medium text-ink-secondary underline decoration-hairline-strong underline-offset-4 hover:text-ink"
                      >
                        Open check
                      </button>
                    )}
                  </div>

                  {order.kitchenStatus === 'open' && (
                    <button
                      type="button"
                      onClick={() => onUpdateKitchenStatus(order.id, 'preparing')}
                      className="tap-target flex min-h-[48px] w-full items-center justify-center rounded-xl bg-ink text-sm font-medium text-[#FAF8F4] hover:bg-ink/90"
                    >
                      Start preparing
                    </button>
                  )}

                  {order.kitchenStatus === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => onUpdateKitchenStatus(order.id, 'ready')}
                      className="tap-target flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sage text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
                    >
                      <Check className="h-4 w-4" />
                      Mark ready
                    </button>
                  )}

                  {order.kitchenStatus === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onUpdateKitchenStatus(order.id, 'completed')}
                      className="tap-target flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-sage bg-sage-soft text-sm font-medium text-sage hover:bg-sage hover:text-[#FAF8F4]"
                    >
                      <CheckCheck className="h-4 w-4" />
                      Served &amp; close ticket
                    </button>
                  )}

                  {order.kitchenStatus === 'completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateKitchenStatus(order.id, 'open')}
                      className="tap-target flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-parchment"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Recall ticket
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
