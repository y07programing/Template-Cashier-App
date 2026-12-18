import { useEffect, useMemo, useState } from 'react';
import { Bell, Plus, UserCheck, X } from 'lucide-react';
import type {
  Reservation,
  ReservationStatus,
  WaitlistEntry,
} from '../types';
import {
  formatDisplayDate,
  formatTime12h,
  getTodayDateString,
  minutesSince,
  TABLE_OPTIONS,
} from '../utils/format';

interface BookViewProps {
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  onAddReservation: (entry: Omit<Reservation, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateReservationStatus: (id: string, status: ReservationStatus) => void;
  onSeatReservationToRegister: (res: Reservation) => void;
  onAddWaitlist: (entry: Omit<WaitlistEntry, 'id' | 'joinedAt' | 'status'>) => void;
  onNotifyWaitlist: (id: string) => void;
  onSeatWaitlistToRegister: (entry: WaitlistEntry, tableLabel: string) => void;
  onRemoveWaitlist: (id: string) => void;
}

const RES_STATUS_LABELS: Record<ReservationStatus, string> = {
  upcoming: 'Upcoming',
  seated: 'Seated',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

const TIME_SLOTS = [
  '16:30',
  '16:45',
  '17:00',
  '17:15',
  '17:30',
  '17:45',
  '18:00',
  '18:15',
  '18:30',
  '18:45',
  '19:00',
  '19:15',
  '19:30',
  '19:45',
  '20:00',
  '20:15',
  '20:30',
  '21:00',
  '21:30',
];

export function BookView({
  reservations,
  waitlist,
  onAddReservation,
  onUpdateReservationStatus,
  onSeatReservationToRegister,
  onAddWaitlist,
  onNotifyWaitlist,
  onSeatWaitlistToRegister,
  onRemoveWaitlist,
}: BookViewProps) {
  const [tab, setTab] = useState<'reservations' | 'waitlist'>('reservations');
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [resFilter, setResFilter] = useState<'all' | ReservationStatus>('all');
  const [showAddRes, setShowAddRes] = useState(false);
  const [showAddWait, setShowAddWait] = useState(false);
  const [seatingWaitId, setSeatingWaitId] = useState<string | null>(null);
  const [seatTableChoice, setSeatTableChoice] = useState('Table 8');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // New reservation form
  const [rName, setRName] = useState('');
  const [rSize, setRSize] = useState(2);
  const [rTime, setRTime] = useState('18:30');
  const [rTable, setRTable] = useState('Table 3');
  const [rPhone, setRPhone] = useState('');
  const [rNotes, setRNotes] = useState('');

  // New waitlist form
  const [wName, setWName] = useState('');
  const [wSize, setWSize] = useState(2);
  const [wEst, setWEst] = useState(20);
  const [wPhone, setWPhone] = useState('');
  const [wNotes, setWNotes] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dayReservations = useMemo(
    () =>
      reservations
        .filter((r) => r.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [reservations, selectedDate]
  );

  const visibleReservations = useMemo(() => {
    if (resFilter === 'all') return dayReservations;
    return dayReservations.filter((r) => r.status === resFilter);
  }, [dayReservations, resFilter]);

  const activeWaitlist = useMemo(
    () =>
      waitlist
        .filter((w) => w.status === 'waiting' || w.status === 'notified')
        .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt)),
    [waitlist]
  );

  const summary = useMemo(() => {
    const bookedCovers = dayReservations
      .filter((r) => r.status !== 'cancelled' && r.status !== 'no_show')
      .reduce((acc, r) => acc + r.partySize, 0);
    const seatedCovers = dayReservations
      .filter((r) => r.status === 'seated' || r.status === 'completed')
      .reduce((acc, r) => acc + r.partySize, 0);
    const waitingParties = activeWaitlist.length;
    const avgQuotedWait =
      waitingParties > 0
        ? Math.round(
            activeWaitlist.reduce((acc, w) => acc + w.estimatedWaitMinutes, 0) /
              waitingParties
          )
        : 0;
    return { bookedCovers, seatedCovers, waitingParties, avgQuotedWait };
  }, [dayReservations, activeWaitlist]);

  const handleSubmitReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim()) return;
    onAddReservation({
      guestName: rName.trim(),
      partySize: rSize,
      date: selectedDate,
      time: rTime,
      tableLabel: rTable,
      phone: rPhone.trim(),
      notes: rNotes.trim(),
    });
    setRName('');
    setRSize(2);
    setRPhone('');
    setRNotes('');
    setShowAddRes(false);
  };

  const handleSubmitWaitlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    onAddWaitlist({
      guestName: wName.trim(),
      partySize: wSize,
      estimatedWaitMinutes: wEst,
      phone: wPhone.trim(),
      notes: wNotes.trim(),
    });
    setWName('');
    setWSize(2);
    setWEst(20);
    setWPhone('');
    setWNotes('');
    setShowAddWait(false);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:pb-12">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-ink-muted">{formatDisplayDate(selectedDate)}</p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Reservations &amp; waitlist
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'reservations' && (
            <input
              type="date"
              aria-label="Reservation date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-11 rounded-xl border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
            />
          )}
          <button
            type="button"
            onClick={() =>
              tab === 'reservations' ? setShowAddRes(true) : setShowAddWait(true)
            }
            className="tap-target flex min-h-[44px] items-center gap-2 rounded-xl bg-sage px-4 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {tab === 'reservations' ? 'New reservation' : 'Add walk-in'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-2 gap-4 rounded-2xl border border-hairline bg-surface p-5 sm:grid-cols-4 sm:divide-x sm:divide-hairline">
        <div className="sm:pr-4">
          <p className="text-xs text-ink-muted">Covers booked</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
            {summary.bookedCovers}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-ink-muted">Seated &amp; served</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-sage">
            {summary.seatedCovers}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-ink-muted">Waiting parties</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
            {summary.waitingParties}
          </p>
        </div>
        <div className="sm:pl-4">
          <p className="text-xs text-ink-muted">Avg quoted wait</p>
          <p className="mt-1 font-display text-3xl font-medium tabular-nums text-ink">
            {summary.avgQuotedWait > 0 ? `${summary.avgQuotedWait}m` : '—'}
          </p>
        </div>
      </div>

      {/* Segmented View Switch + Secondary Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-xl bg-parchment p-1">
          <button
            type="button"
            onClick={() => setTab('reservations')}
            className={`tap-target min-h-[42px] whitespace-nowrap rounded-lg px-5 text-sm font-medium ${
              tab === 'reservations'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Reservations ({dayReservations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('waitlist')}
            className={`tap-target min-h-[42px] whitespace-nowrap rounded-lg px-5 text-sm font-medium ${
              tab === 'waitlist'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Waitlist ({activeWaitlist.length})
          </button>
        </div>

        {tab === 'reservations' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 quiet-scroll">
            {(['all', 'upcoming', 'seated', 'completed', 'cancelled'] as const).map((s) => {
              const active = resFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setResFilter(s)}
                  className={`tap-target min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-medium ${
                    active
                      ? 'bg-ink text-[#FAF8F4]'
                      : 'text-ink-secondary hover:bg-parchment hover:text-ink'
                  }`}
                >
                  {s === 'all' ? 'All' : RES_STATUS_LABELS[s]}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Reservations List */}
      {tab === 'reservations' && (
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          {visibleReservations.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-2xl text-ink">No reservations on this date</p>
              <p className="mt-1 text-sm text-ink-secondary">
                Add a table booking to populate the evening seating chart.
              </p>
              <button
                type="button"
                onClick={() => setShowAddRes(true)}
                className="tap-target mt-5 min-h-[44px] rounded-xl bg-sage px-5 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
              >
                New reservation
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {visibleReservations.map((res) => (
                <li
                  key={res.id}
                  className="flex flex-col gap-4 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex items-start gap-5">
                    <div className="w-20 shrink-0 pt-0.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-ink">
                        {formatTime12h(res.time)}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{res.tableLabel}</p>
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h3 className="font-display text-xl font-medium text-ink">
                          {res.guestName}
                        </h3>
                        <span className="text-xs text-ink-muted">
                          {res.partySize} guests ·{' '}
                          <span
                            className={
                              res.status === 'seated'
                                ? 'font-medium text-sage'
                                : res.status === 'upcoming'
                                  ? 'font-medium text-brass'
                                  : 'text-ink-muted'
                            }
                          >
                            {RES_STATUS_LABELS[res.status]}
                          </span>
                        </span>
                      </div>
                      {(res.phone || res.notes) && (
                        <p className="mt-1 text-xs text-ink-secondary">
                          {res.phone}
                          {res.phone && res.notes ? ' · ' : ''}
                          {res.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    {res.status === 'upcoming' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onSeatReservationToRegister(res)}
                          className="tap-target flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sage px-4 text-xs font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
                        >
                          <UserCheck className="h-4 w-4" />
                          Seat &amp; open tab
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateReservationStatus(res.id, 'no_show')}
                          className="tap-target min-h-[42px] rounded-xl border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink-secondary hover:bg-parchment hover:text-ink whitespace-nowrap"
                        >
                          No-show
                        </button>
                      </>
                    )}
                    {res.status === 'seated' && (
                      <button
                        type="button"
                        onClick={() => onUpdateReservationStatus(res.id, 'completed')}
                        className="tap-target min-h-[42px] rounded-xl border border-hairline-strong bg-surface px-4 text-xs font-medium text-ink hover:bg-parchment whitespace-nowrap"
                      >
                        Mark completed
                      </button>
                    )}
                    {(res.status === 'completed' ||
                      res.status === 'cancelled' ||
                      res.status === 'no_show') && (
                      <button
                        type="button"
                        onClick={() => onUpdateReservationStatus(res.id, 'upcoming')}
                        className="tap-target min-h-[40px] rounded-xl px-3 text-xs font-medium text-ink-secondary underline decoration-hairline-strong underline-offset-4 hover:text-ink whitespace-nowrap"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Waitlist Queue */}
      {tab === 'waitlist' && (
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          {activeWaitlist.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-2xl text-ink">No walk-ins waiting</p>
              <p className="mt-1 text-sm text-ink-secondary">
                Add walk-in guests here to quote wait times and seat them straight into the register.
              </p>
              <button
                type="button"
                onClick={() => setShowAddWait(true)}
                className="tap-target mt-5 min-h-[44px] rounded-xl bg-sage px-5 text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
              >
                Add walk-in
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {activeWaitlist.map((entry, idx) => {
                const elapsed = minutesSince(entry.joinedAt, nowMs);
                const overQuoted = elapsed >= entry.estimatedWaitMinutes;
                const isPickingTable = seatingWaitId === entry.id;

                return (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-4 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex items-start gap-4">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment font-mono text-sm font-semibold tabular-nums text-ink">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <h3 className="font-display text-xl font-medium text-ink">
                            {entry.guestName}
                          </h3>
                          <span className="text-xs text-ink-muted">
                            {entry.partySize} guests ·{' '}
                            {entry.status === 'notified' ? (
                              <span className="font-medium text-sage">Notified ready</span>
                            ) : (
                              <span className={overQuoted ? 'font-medium text-burgundy' : ''}>
                                Waiting {elapsed}m of {entry.estimatedWaitMinutes}m quoted
                              </span>
                            )}
                          </span>
                        </div>
                        {(entry.phone || entry.notes) && (
                          <p className="mt-1 text-xs text-ink-secondary">
                            {entry.phone}
                            {entry.phone && entry.notes ? ' · ' : ''}
                            {entry.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {isPickingTable ? (
                        <>
                          <select
                            aria-label="Assign table"
                            value={seatTableChoice}
                            onChange={(e) => setSeatTableChoice(e.target.value)}
                            className="h-11 rounded-xl border border-hairline-strong bg-canvas px-3 text-xs font-medium text-ink"
                          >
                            {TABLE_OPTIONS.filter((t) => t !== 'Takeout').map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              onSeatWaitlistToRegister(entry, seatTableChoice);
                              setSeatingWaitId(null);
                            }}
                            className="tap-target min-h-[42px] rounded-xl bg-sage px-4 text-xs font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
                          >
                            Confirm &amp; open tab
                          </button>
                          <button
                            type="button"
                            onClick={() => setSeatingWaitId(null)}
                            className="tap-target min-h-[42px] rounded-xl border border-hairline bg-canvas px-3 text-xs text-ink-secondary"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          {entry.status === 'waiting' && (
                            <button
                              type="button"
                              onClick={() => onNotifyWaitlist(entry.id)}
                              className="tap-target flex min-h-[42px] items-center gap-1.5 rounded-xl border border-brass/40 bg-brass-soft px-3.5 text-xs font-medium text-brass hover:bg-brass/15 whitespace-nowrap"
                            >
                              <Bell className="h-3.5 w-3.5" />
                              Notify ready
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSeatTableChoice(entry.tableLabel || 'Table 8');
                              setSeatingWaitId(entry.id);
                            }}
                            className="tap-target flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sage px-4 text-xs font-medium text-[#FAF8F4] hover:bg-sage-hover whitespace-nowrap"
                          >
                            <UserCheck className="h-4 w-4" />
                            Seat party
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveWaitlist(entry.id)}
                            className="tap-target min-h-[42px] rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary hover:bg-parchment hover:text-burgundy whitespace-nowrap"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Add Reservation Modal */}
      {showAddRes && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="New reservation"
        >
          <form
            onSubmit={handleSubmitReservation}
            className="w-full max-w-md rounded-t-3xl border border-hairline bg-surface p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                New reservation
              </h2>
              <button
                type="button"
                onClick={() => setShowAddRes(false)}
                aria-label="Close modal"
                className="tap-target flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Guest name</span>
                <input
                  required
                  type="text"
                  value={rName}
                  onChange={(e) => setRName(e.target.value)}
                  placeholder="Full name"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Guests</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={rSize}
                    onChange={(e) => setRSize(Number(e.target.value) || 1)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Time</span>
                  <select
                    value={rTime}
                    onChange={(e) => setRTime(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-2 text-sm text-ink focus:border-sage focus:outline-none"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {formatTime12h(slot)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Table</span>
                  <select
                    value={rTable}
                    onChange={(e) => setRTable(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-2 text-sm text-ink focus:border-sage focus:outline-none"
                  >
                    {TABLE_OPTIONS.filter((t) => t !== 'Takeout').map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Phone (optional)</span>
                <input
                  type="tel"
                  value={rPhone}
                  onChange={(e) => setRPhone(e.target.value)}
                  placeholder="(503) 555-0100"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Notes or allergies</span>
                <input
                  type="text"
                  value={rNotes}
                  onChange={(e) => setRNotes(e.target.value)}
                  placeholder="Anniversary, high chair, gluten-free..."
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowAddRes(false)}
                className="tap-target min-h-[48px] rounded-xl border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-parchment"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tap-target min-h-[48px] rounded-xl bg-sage text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
              >
                Save booking
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Walk-in Waitlist Modal */}
      {showAddWait && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Add walk-in party"
        >
          <form
            onSubmit={handleSubmitWaitlist}
            className="w-full max-w-md rounded-t-3xl border border-hairline bg-surface p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="font-display text-2xl font-medium text-ink">
                Add to waitlist
              </h2>
              <button
                type="button"
                onClick={() => setShowAddWait(false)}
                aria-label="Close modal"
                className="tap-target flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Guest name</span>
                <input
                  required
                  type="text"
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="First and last name"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Party size</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={wSize}
                    onChange={(e) => setWSize(Number(e.target.value) || 1)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-ink-muted">Quoted wait (min)</span>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    step={5}
                    value={wEst}
                    onChange={(e) => setWEst(Number(e.target.value) || 15)}
                    className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3 font-mono text-sm tabular-nums text-ink focus:border-sage focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Phone (optional)</span>
                <input
                  type="tel"
                  value={wPhone}
                  onChange={(e) => setWPhone(e.target.value)}
                  placeholder="(503) 555-0100"
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-ink-muted">Notes</span>
                <input
                  type="text"
                  value={wNotes}
                  onChange={(e) => setWNotes(e.target.value)}
                  placeholder="Bar seating okay, patio..."
                  className="h-11 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-sage focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowAddWait(false)}
                className="tap-target min-h-[48px] rounded-xl border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-parchment"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tap-target min-h-[48px] rounded-xl bg-sage text-sm font-medium text-[#FAF8F4] hover:bg-sage-hover"
              >
                Add party
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
