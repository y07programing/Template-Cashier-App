export type ViewKey = 'register' | 'kitchen' | 'book' | 'inventory' | 'report';

export type DishCategory = 'Starters' | 'Mains' | 'Sides' | 'Drinks' | 'Desserts';

export type DishIllustrationKey =
  | 'sourdough'
  | 'little_gem'
  | 'crispy_potatoes'
  | 'broccolini'
  | 'orange_wine'
  | 'espresso_martini';

export interface Dish {
  id: string;
  name: string;
  category: DishCategory;
  description: string;
  price: number;
  imageUrl?: string;
  illustrationKey?: DishIllustrationKey;
  happyHourEligible: boolean;
  soldOut: boolean;
  stockCount: number | null; // null = unlimited / not counted
  lowStockThreshold: number;
  prepMinutes: number;
  dietary?: string; // e.g., "GF", "V", "VG"
}

export interface OrderItem {
  lineId: string;
  dishId: string;
  name: string;
  category: DishCategory;
  unitPrice: number;
  quantity: number;
  note: string;
  happyHourEligible: boolean;
  doneInKitchen?: boolean;
}

export type OrderDiscountType =
  | 'none'
  | 'happy_hour'
  | 'industry_10'
  | 'courtesy_15'
  | 'comp_full';

export type PaymentMethod = 'card' | 'cash' | 'split';

export type KitchenStatus = 'open' | 'preparing' | 'ready' | 'completed';

export interface Order {
  id: string;
  ticketNumber: number;
  tableLabel: string;
  covers: number;
  items: OrderItem[];
  orderNote: string;
  happyHourActiveAtOrder: boolean;
  discountType: OrderDiscountType;
  customDiscountAmount: number;
  status: 'draft' | 'sent' | 'paid';
  kitchenStatus: KitchenStatus;
  createdAt: string; // ISO string
  sentAt?: string;
  readyAt?: string;
  completedAt?: string;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  tipAmount: number;
  amountTendered?: number;
  splitDetails?: {
    cardAmount: number;
    cashAmount: number;
  };
  totalsSnapshot?: OrderTotals;
}

export interface OrderTotals {
  grossSubtotal: number;
  happyHourDiscount: number;
  otherDiscount: number;
  totalDiscount: number;
  netSubtotal: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  itemCount: number;
}

export interface HappyHourConfig {
  active: boolean;
  discountPercent: number; // e.g., 20
  label: string; // e.g., "Daily 4–6 PM"
  categories: DishCategory[];
}

export type ReservationStatus = 'upcoming' | 'seated' | 'completed' | 'cancelled' | 'no_show';

export interface Reservation {
  id: string;
  guestName: string;
  partySize: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (24h)
  tableLabel: string;
  phone: string;
  notes: string;
  status: ReservationStatus;
  createdAt: string;
}

export type WaitlistStatus = 'waiting' | 'notified' | 'seated' | 'removed';

export interface WaitlistEntry {
  id: string;
  guestName: string;
  partySize: number;
  estimatedWaitMinutes: number;
  phone: string;
  notes: string;
  status: WaitlistStatus;
  tableLabel?: string;
  joinedAt: string; // ISO
  notifiedAt?: string;
}

export interface RestaurantState {
  restaurantName: string;
  taxRate: number; // e.g., 0.085
  nextTicketNumber: number;
  businessDate: string; // YYYY-MM-DD
  happyHour: HappyHourConfig;
  dishes: Dish[];
  orders: Order[];
  activeOrderId: string | null;
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  shiftNote: string;
}
