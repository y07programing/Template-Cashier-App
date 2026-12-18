import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  FileText,
  Package,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  Dish,
  HappyHourConfig,
  KitchenStatus,
  Order,
  PaymentMethod,
  Reservation,
  ReservationStatus,
  RestaurantState,
  ViewKey,
  WaitlistEntry,
} from './types';
import { createSeedState, loadRestaurantState, saveRestaurantState } from './data/seed';
import {
  calculateOrderTotals,
  getTodayDateString,
  makeId,
} from './utils/format';
import { RegisterView } from './components/RegisterView';
import { KitchenView } from './components/KitchenView';
import { BookView } from './components/BookView';
import { InventoryView } from './components/InventoryView';
import { ReportView } from './components/ReportView';

const NAV_ITEMS: { key: ViewKey; label: string; icon: typeof UtensilsCrossed }[] = [
  { key: 'register', label: 'Register', icon: UtensilsCrossed },
  { key: 'kitchen', label: 'Kitchen', icon: ChefHat },
  { key: 'book', label: 'Book', icon: BookOpen },
  { key: 'inventory', label: 'Menu', icon: Package },
  { key: 'report', label: 'Report', icon: FileText },
];

export default function App() {
  const [state, setState] = useState<RestaurantState>(() => loadRestaurantState());
  const [view, setView] = useState<ViewKey>('register');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    saveRestaurantState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeOrder = useMemo(
    () => state.orders.find((o) => o.id === state.activeOrderId && o.status !== 'paid') || null,
    [state.orders, state.activeOrderId]
  );

  const openKitchenCount = useMemo(
    () => state.orders.filter((o) => o.status === 'sent' && o.kitchenStatus !== 'completed').length,
    [state.orders]
  );

  const createOrderRecord = useCallback(
    (prev: RestaurantState, tableLabel = 'Table 2', covers = 2, orderNote = ''): Order => ({
      id: makeId('ord'),
      ticketNumber: prev.nextTicketNumber,
      tableLabel,
      covers,
      items: [],
      orderNote,
      happyHourActiveAtOrder: prev.happyHour.active,
      discountType: 'none',
      customDiscountAmount: 0,
      status: 'draft',
      kitchenStatus: 'open',
      createdAt: new Date().toISOString(),
      tipAmount: 0,
    }),
    []
  );

  const handleNewOrder = useCallback(() => {
    setState((prev) => {
      const next = createOrderRecord(prev, 'Table 2', 2);
      return {
        ...prev,
        nextTicketNumber: prev.nextTicketNumber + 1,
        orders: [...prev.orders, next],
        activeOrderId: next.id,
      };
    });
    setView('register');
    showToast('Started new ticket');
  }, [createOrderRecord, showToast]);

  const handleAddDishToOrder = useCallback(
    (dish: Dish) => {
      if (dish.soldOut) {
        showToast(`${dish.name} is sold out`);
        return;
      }

      setState((prev) => {
        let targetOrderId = prev.activeOrderId;
        let nextOrders = [...prev.orders];
        let nextTicketNumber = prev.nextTicketNumber;

        let targetIdx = nextOrders.findIndex(
          (o) => o.id === targetOrderId && o.status !== 'paid'
        );

        if (targetIdx === -1) {
          const fresh = createOrderRecord(prev, 'Table 2', 2);
          nextOrders.push(fresh);
          targetOrderId = fresh.id;
          targetIdx = nextOrders.length - 1;
          nextTicketNumber += 1;
        }

        const order = { ...nextOrders[targetIdx] };
        const items = [...order.items];
        const existingIdx = items.findIndex((i) => i.dishId === dish.id && !i.note);

        if (existingIdx !== -1) {
          items[existingIdx] = {
            ...items[existingIdx],
            quantity: items[existingIdx].quantity + 1,
          };
        } else {
          items.push({
            lineId: makeId('ln'),
            dishId: dish.id,
            name: dish.name,
            category: dish.category,
            unitPrice: dish.price,
            quantity: 1,
            note: '',
            happyHourEligible: dish.happyHourEligible,
            doneInKitchen: false,
          });
        }

        order.items = items;
        nextOrders[targetIdx] = order;

        return {
          ...prev,
          nextTicketNumber,
          orders: nextOrders,
          activeOrderId: targetOrderId,
        };
      });
    },
    [createOrderRecord, showToast]
  );

  const handleUpdateItemQty = useCallback((lineId: string, delta: number) => {
    setState((prev) => {
      const idx = prev.orders.findIndex((o) => o.id === prev.activeOrderId);
      if (idx === -1) return prev;
      const order = prev.orders[idx];
      const nextItems = order.items
        .map((it) =>
          it.lineId === lineId ? { ...it, quantity: it.quantity + delta } : it
        )
        .filter((it) => it.quantity > 0);

      const nextOrders = [...prev.orders];
      nextOrders[idx] = { ...order, items: nextItems };
      return { ...prev, orders: nextOrders };
    });
  }, []);

  const handleUpdateItemNote = useCallback((lineId: string, note: string) => {
    setState((prev) => {
      const idx = prev.orders.findIndex((o) => o.id === prev.activeOrderId);
      if (idx === -1) return prev;
      const order = prev.orders[idx];
      const nextOrders = [...prev.orders];
      nextOrders[idx] = {
        ...order,
        items: order.items.map((it) => (it.lineId === lineId ? { ...it, note } : it)),
      };
      return { ...prev, orders: nextOrders };
    });
  }, []);

  const handleUpdateOrderMeta = useCallback(
    (
      patch: Partial<
        Pick<
          Order,
          'tableLabel' | 'covers' | 'orderNote' | 'discountType' | 'customDiscountAmount'
        >
      >
    ) => {
      setState((prev) => {
        const idx = prev.orders.findIndex((o) => o.id === prev.activeOrderId);
        if (idx === -1) return prev;
        const nextOrders = [...prev.orders];
        nextOrders[idx] = { ...nextOrders[idx], ...patch };
        return { ...prev, orders: nextOrders };
      });
    },
    []
  );

  const handleClearDraft = useCallback(() => {
    setState((prev) => {
      const idx = prev.orders.findIndex((o) => o.id === prev.activeOrderId);
      if (idx === -1) return prev;
      const nextOrders = [...prev.orders];
      nextOrders[idx] = { ...nextOrders[idx], items: [], orderNote: '' };
      return { ...prev, orders: nextOrders };
    });
    showToast('Ticket cleared');
  }, [showToast]);

  const handleSendToKitchen = useCallback(() => {
    setState((prev) => {
      const idx = prev.orders.findIndex((o) => o.id === prev.activeOrderId);
      if (idx === -1) return prev;
      const order = prev.orders[idx];
      if (order.items.length === 0) return prev;
      const nowIso = new Date().toISOString();
      const nextOrders = [...prev.orders];
      nextOrders[idx] = {
        ...order,
        status: 'sent',
        kitchenStatus: order.kitchenStatus === 'completed' ? 'open' : order.kitchenStatus,
        sentAt: order.sentAt || nowIso,
        happyHourActiveAtOrder: prev.happyHour.active,
      };
      return { ...prev, orders: nextOrders };
    });
    showToast('Sent to kitchen display');
  }, [showToast]);

  const handleToggleHappyHour = useCallback(() => {
    const nextActive = !state.happyHour.active;
    setState((prev) => ({
      ...prev,
      happyHour: { ...prev.happyHour, active: nextActive },
    }));
    showToast(
      nextActive
        ? `Happy Hour turned on (${state.happyHour.discountPercent}% off)`
        : 'Happy Hour turned off'
    );
  }, [state.happyHour.active, state.happyHour.discountPercent, showToast]);

  const handleUpdateHappyHour = useCallback((patch: Partial<HappyHourConfig>) => {
    setState((prev) => ({
      ...prev,
      happyHour: { ...prev.happyHour, ...patch },
    }));
  }, []);

  const handleCompletePayment = useCallback(
    (payload: {
      orderId: string;
      paymentMethod: PaymentMethod;
      tipAmount: number;
      amountTendered?: number;
      splitDetails?: { cardAmount: number; cashAmount: number };
      printAfter: boolean;
    }) => {
      setState((prev) => {
        const idx = prev.orders.findIndex((o) => o.id === payload.orderId);
        if (idx === -1) return prev;
        const order = prev.orders[idx];
        const nowIso = new Date().toISOString();

        const updatedDraft: Order = {
          ...order,
          happyHourActiveAtOrder: prev.happyHour.active,
          tipAmount: payload.tipAmount,
        };

        const totalsSnapshot = calculateOrderTotals(
          updatedDraft,
          prev.happyHour,
          prev.taxRate,
          prev.happyHour.active
        );

        // Decrement tracked inventory counts
        const nextDishes = prev.dishes.map((dish) => {
          if (dish.stockCount === null) return dish;
          const orderedQty = order.items
            .filter((i) => i.dishId === dish.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          if (orderedQty === 0) return dish;
          const nextStock = Math.max(0, dish.stockCount - orderedQty);
          return {
            ...dish,
            stockCount: nextStock,
            soldOut: nextStock === 0 ? true : dish.soldOut,
          };
        });

        const nextOrders = [...prev.orders];
        nextOrders[idx] = {
          ...updatedDraft,
          status: 'paid',
          kitchenStatus: 'completed',
          paidAt: nowIso,
          completedAt: order.completedAt || nowIso,
          paymentMethod: payload.paymentMethod,
          amountTendered: payload.amountTendered,
          splitDetails: payload.splitDetails,
          totalsSnapshot,
        };

        const remainingOpen = nextOrders.find((o) => o.status !== 'paid');

        return {
          ...prev,
          dishes: nextDishes,
          orders: nextOrders,
          activeOrderId: remainingOpen ? remainingOpen.id : null,
        };
      });
    },
    []
  );

  // Kitchen Display handlers
  const handleToggleKitchenItem = useCallback((orderId: string, lineId: string) => {
    setState((prev) => {
      const idx = prev.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) return prev;
      const order = prev.orders[idx];
      const nextOrders = [...prev.orders];
      nextOrders[idx] = {
        ...order,
        items: order.items.map((item) =>
          item.lineId === lineId
            ? { ...item, doneInKitchen: !item.doneInKitchen }
            : item
        ),
      };
      return { ...prev, orders: nextOrders };
    });
  }, []);

  const handleUpdateKitchenStatus = useCallback(
    (orderId: string, nextStatus: KitchenStatus) => {
      setState((prev) => {
        const idx = prev.orders.findIndex((o) => o.id === orderId);
        if (idx === -1) return prev;
        const order = prev.orders[idx];
        const nowIso = new Date().toISOString();
        const nextOrders = [...prev.orders];
        nextOrders[idx] = {
          ...order,
          kitchenStatus: nextStatus,
          readyAt: nextStatus === 'ready' ? nowIso : order.readyAt,
          completedAt: nextStatus === 'completed' ? nowIso : order.completedAt,
          items:
            nextStatus === 'completed' || nextStatus === 'ready'
              ? order.items.map((i) => ({ ...i, doneInKitchen: true }))
              : order.items,
        };
        return { ...prev, orders: nextOrders };
      });
      if (nextStatus === 'ready') showToast('Ticket marked ready to run');
      if (nextStatus === 'completed') showToast('Ticket closed');
    },
    [showToast]
  );

  // Reservations & Waitlist handlers
  const handleAddReservation = useCallback(
    (entry: Omit<Reservation, 'id' | 'createdAt' | 'status'>) => {
      setState((prev) => ({
        ...prev,
        reservations: [
          ...prev.reservations,
          {
            ...entry,
            id: makeId('res'),
            status: 'upcoming',
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      showToast(`Booked ${entry.guestName}`);
    },
    [showToast]
  );

  const handleUpdateReservationStatus = useCallback(
    (id: string, status: ReservationStatus) => {
      setState((prev) => ({
        ...prev,
        reservations: prev.reservations.map((r) => (r.id === id ? { ...r, status } : r)),
      }));
    },
    []
  );

  const handleSeatReservationToRegister = useCallback(
    (res: Reservation) => {
      setState((prev) => {
        const fresh = createOrderRecord(
          prev,
          res.tableLabel || 'Table 1',
          res.partySize,
          res.notes
        );
        return {
          ...prev,
          nextTicketNumber: prev.nextTicketNumber + 1,
          reservations: prev.reservations.map((r) =>
            r.id === res.id ? { ...r, status: 'seated' } : r
          ),
          orders: [...prev.orders, fresh],
          activeOrderId: fresh.id,
        };
      });
      setView('register');
      showToast(`Seated ${res.guestName} at ${res.tableLabel}`);
    },
    [createOrderRecord, showToast]
  );

  const handleAddWaitlist = useCallback(
    (entry: Omit<WaitlistEntry, 'id' | 'joinedAt' | 'status'>) => {
      setState((prev) => ({
        ...prev,
        waitlist: [
          ...prev.waitlist,
          {
            ...entry,
            id: makeId('wl'),
            status: 'waiting',
            joinedAt: new Date().toISOString(),
          },
        ],
      }));
      showToast(`Added ${entry.guestName} to waitlist`);
    },
    [showToast]
  );

  const handleNotifyWaitlist = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        waitlist: prev.waitlist.map((w) =>
          w.id === id
            ? { ...w, status: 'notified', notifiedAt: new Date().toISOString() }
            : w
        ),
      }));
      showToast('Party marked ready');
    },
    [showToast]
  );

  const handleSeatWaitlistToRegister = useCallback(
    (entry: WaitlistEntry, tableLabel: string) => {
      setState((prev) => {
        const fresh = createOrderRecord(prev, tableLabel, entry.partySize, entry.notes);
        return {
          ...prev,
          nextTicketNumber: prev.nextTicketNumber + 1,
          waitlist: prev.waitlist.map((w) =>
            w.id === entry.id ? { ...w, status: 'seated', tableLabel } : w
          ),
          orders: [...prev.orders, fresh],
          activeOrderId: fresh.id,
        };
      });
      setView('register');
      showToast(`Seated ${entry.guestName} at ${tableLabel}`);
    },
    [createOrderRecord, showToast]
  );

  const handleRemoveWaitlist = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        waitlist: prev.waitlist.filter((w) => w.id !== id),
      }));
      showToast('Removed from waitlist');
    },
    [showToast]
  );

  // Inventory handlers
  const handleToggleSoldOut = useCallback(
    (dishId: string) => {
      const target = state.dishes.find((d) => d.id === dishId);
      if (!target) return;
      const nextSoldOut = !target.soldOut;
      setState((prev) => ({
        ...prev,
        dishes: prev.dishes.map((d) =>
          d.id === dishId
            ? {
                ...d,
                soldOut: nextSoldOut,
                stockCount:
                  !nextSoldOut && d.stockCount === 0 ? 10 : d.stockCount,
              }
            : d
        ),
      }));
      showToast(
        nextSoldOut
          ? `${target.name} marked sold out`
          : `${target.name} restored to menu`
      );
    },
    [state.dishes, showToast]
  );

  const handleUpdateDish = useCallback((dishId: string, patch: Partial<Dish>) => {
    setState((prev) => ({
      ...prev,
      dishes: prev.dishes.map((d) => (d.id === dishId ? { ...d, ...patch } : d)),
    }));
  }, []);

  const handleCreateMenuDish = useCallback(
    (dish: Omit<Dish, 'id'>) => {
      setState((prev) => ({
        ...prev,
        dishes: [{ ...dish, id: makeId('dish') }, ...prev.dishes],
      }));
      showToast(`Added ${dish.name} to menu`);
    },
    [showToast]
  );

  // End-of-day reset actions
  const handleStartNewDay = useCallback(() => {
    setState((prev) => ({
      ...prev,
      businessDate: getTodayDateString(),
      nextTicketNumber: 101,
      orders: [],
      activeOrderId: null,
      shiftNote: '',
      waitlist: [],
      reservations: prev.reservations.filter((r) => r.date > prev.businessDate),
    }));
    showToast('Started fresh business day');
  }, [showToast]);

  const handleResetSampleData = useCallback(() => {
    setState(createSeedState());
    showToast('Restored sample shift data');
  }, [showToast]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-40 h-[69px] border-b border-hairline bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('register')}
            className="font-display text-2xl font-medium tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            Linden Table
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map(({ key, label }) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-ink'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {label}
                  {key === 'kitchen' && openKitchenCount > 0 && (
                    <span className="ml-1.5 font-mono text-xs tabular-nums text-brass">
                      {openKitchenCount}
                    </span>
                  )}
                  <span
                    className={`absolute bottom-0 left-0 right-0 h-[1.5px] transition-opacity ${
                      active ? 'bg-sage opacity-100' : 'bg-transparent opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewOrder}
              className="tap-target min-h-[44px] rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap shrink-0"
            >
              New ticket
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col">
        {view === 'register' && (
          <RegisterView
            restaurantName={state.restaurantName}
            dishes={state.dishes}
            orders={state.orders}
            activeOrder={activeOrder}
            happyHour={state.happyHour}
            taxRate={state.taxRate}
            onSelectOrder={(orderId) =>
              setState((prev) => ({ ...prev, activeOrderId: orderId }))
            }
            onNewOrder={handleNewOrder}
            onAddDish={handleAddDishToOrder}
            onUpdateItemQty={handleUpdateItemQty}
            onUpdateItemNote={handleUpdateItemNote}
            onUpdateOrderMeta={handleUpdateOrderMeta}
            onClearDraft={handleClearDraft}
            onSendToKitchen={handleSendToKitchen}
            onToggleHappyHour={handleToggleHappyHour}
            onUpdateHappyHour={handleUpdateHappyHour}
            onCompletePayment={handleCompletePayment}
          />
        )}

        {view === 'kitchen' && (
          <KitchenView
            orders={state.orders}
            onToggleKitchenItem={handleToggleKitchenItem}
            onUpdateKitchenStatus={handleUpdateKitchenStatus}
            onOpenInRegister={(orderId) => {
              setState((prev) => ({ ...prev, activeOrderId: orderId }));
              setView('register');
            }}
          />
        )}

        {view === 'book' && (
          <BookView
            reservations={state.reservations}
            waitlist={state.waitlist}
            onAddReservation={handleAddReservation}
            onUpdateReservationStatus={handleUpdateReservationStatus}
            onSeatReservationToRegister={handleSeatReservationToRegister}
            onAddWaitlist={handleAddWaitlist}
            onNotifyWaitlist={handleNotifyWaitlist}
            onSeatWaitlistToRegister={handleSeatWaitlistToRegister}
            onRemoveWaitlist={handleRemoveWaitlist}
          />
        )}

        {view === 'inventory' && (
          <InventoryView
            dishes={state.dishes}
            onToggleSoldOut={handleToggleSoldOut}
            onUpdateDish={handleUpdateDish}
            onAddDish={handleCreateMenuDish}
          />
        )}

        {view === 'report' && (
          <ReportView
            restaurantName={state.restaurantName}
            businessDate={state.businessDate}
            orders={state.orders}
            dishes={state.dishes}
            happyHour={state.happyHour}
            taxRate={state.taxRate}
            shiftNote={state.shiftNote}
            onUpdateShiftNote={(note) =>
              setState((prev) => ({ ...prev, shiftNote: note }))
            }
            onStartNewDay={handleStartNewDay}
            onResetSampleData={handleResetSampleData}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid h-[64px] grid-cols-5 border-t border-hairline bg-surface/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = view === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-sage' : 'text-ink-muted'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5 stroke-[1.7]" />
                {key === 'kitchen' && openKitchenCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 font-mono text-[10px] font-semibold tabular-nums text-brass">
                    {openKitchenCount}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-[#FAF8F4] shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
