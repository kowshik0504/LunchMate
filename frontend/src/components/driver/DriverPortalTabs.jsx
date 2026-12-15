import React, { useState, useMemo } from 'react';
import {
  MapPin,
  Phone,
  ShieldCheck,
  Calendar,
  BookOpen,
  Wallet,
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
} from 'lucide-react';

/**
 * Clickable App Wallet Balance Breakdown Modal:
 * Shows per-student credited trips (Student Name, Role, Date, Amount) + trip count.
 */
export const DriverWalletBreakdownModal = ({
  isOpen,
  onClose,
  walletBalance,
  tripCredits = [],
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Driver App Wallet Breakdown"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.72)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: 'min(100%, 560px)',
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: 24,
          borderRadius: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Wallet size={20} color="#F97316" />
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontFamily: 'var(--font-display)' }}>
              App Wallet Credit Breakdown (₹{walletBalance})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet breakdown"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 14 }}>
          Total Gate-OTP Verified Trips: <strong>{tripCredits.length}</strong>
        </div>

        {tripCredits.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No completed Gate-OTP deliveries yet. Each verified school drop credits your App Wallet here.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tripCredits.map((item, idx) => (
              <div
                key={item.orderId || idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border-light)',
                  background: 'rgba(249,115,22,0.04)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: 'var(--text-heading)', fontSize: '0.92rem' }}>
                    {item.studentName}{' '}
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 900,
                        padding: '2px 8px',
                        borderRadius: 99,
                        marginLeft: 6,
                        background: item.roleSlot === 'FLOATER' ? 'rgba(249,115,22,0.16)' : 'rgba(13,148,136,0.16)',
                        color: item.roleSlot === 'FLOATER' ? '#EA580C' : '#0D9488',
                      }}
                    >
                      {item.roleSlot === 'FLOATER' ? 'BACKUP DRIVER' : 'MAIN'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {item.schoolName} • {item.dateIso}
                  </div>
                </div>
                <div style={{ fontWeight: 900, color: '#15803D', fontSize: '1.02rem' }}>
                  +₹{item.amount}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Tab: Parents & Students Directory (Student Name, Parent Name, Mobile, Address + Maps, Per-Day Rate).
 */
export const DriverParentsTab = ({ assignedRoutes = [] }) => (
  <div className="reveal">
    <h3 style={{ fontSize: '1.65rem', fontFamily: 'var(--font-display)', marginBottom: 8, color: 'var(--text-heading)' }}>
      👨‍👩‍👧 Assigned Parents &amp; Students ({assignedRoutes.length})
    </h3>
    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 22 }}>
      Verified pickup contacts, doorstep locations, lunch bell timings, and your per-day payout rate.
    </p>

    {assignedRoutes.length === 0 ? (
      <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
        No active assigned parent routes yet. Accept a route as <strong>Main Driver</strong> or <strong>Backup Floater</strong> on Route Dashboard.
      </div>
    ) : (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))', gap: 18 }}>
        {assignedRoutes.map((route) => {
          const mapsUrl = route.homeCoordinates
            ? `https://www.google.com/maps?q=${route.homeCoordinates.lat},${route.homeCoordinates.lng}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(route.pickupAddress || '')}`;
          return (
            <div key={route.id} className="card" style={{ padding: 20, border: '1.5px solid rgba(13,148,136,0.28)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 900,
                    padding: '3px 10px',
                    borderRadius: 99,
                    background: route.roleSlot === 'FLOATER' ? 'rgba(249,115,22,0.14)' : 'rgba(13,148,136,0.14)',
                    color: route.roleSlot === 'FLOATER' ? '#EA580C' : '#0D9488',
                  }}
                >
                  {route.roleSlot === 'FLOATER' ? 'BACKUP DRIVER' : 'MAIN DRIVER'}
                </span>
                <span style={{ fontWeight: 900, color: '#15803D', fontSize: '1rem' }}>
                  ₹{route.driverPerDayShare}/day
                </span>
              </div>

              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-heading)', marginBottom: 6 }}>
                🎒 {route.studentName}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div><strong>Parent:</strong> {route.parentName}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} color="#0D9488" />
                  <a href={`tel:${route.parentPhone}`} style={{ color: '#0D9488', fontWeight: 700, textDecoration: 'none' }}>
                    +91 {route.parentPhone || 'N/A'}
                  </a>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <MapPin size={14} color="#F97316" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>{route.pickupAddress}</span>
                </div>
                <div><strong>School:</strong> {route.schoolName} • Bell: <strong>{route.lunchTime}</strong></div>
              </div>

              <div style={{ marginTop: 12 }}>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    color: '#0D9488',
                    textDecoration: 'none',
                  }}
                >
                  <ExternalLink size={14} /> Open Doorstep Location in Google Maps
                </a>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

/**
 * Tab: Floater Cover (Open Floater Approvals + Active Floater Routes + Floater Earnings History).
 */
export const DriverFloaterTab = ({
  floaterApprovalRoutes = [],
  assignedFloaterRoutes = [],
  floaterTripCredits = [],
  isOnline,
  isVerified,
  onAcceptFloater,
}) => {
  const floaterTotal = floaterTripCredits.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  return (
    <div className="reveal">
      <h3 style={{ fontSize: '1.65rem', fontFamily: 'var(--font-display)', marginBottom: 8, color: 'var(--text-heading)' }}>
        🛟 Backup Driver Cover &amp; Earnings
      </h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 22 }}>
        Accept nearby Backup Driver standby slots (even if you are Main Driver on another school route). You earn the base route per-day payout when stepping in + Yearly Diwali Bonus!
      </p>

      <div className="card" style={{ padding: 20, marginBottom: 24, border: '1.5px solid rgba(249,115,22,0.35)', background: 'rgba(249,115,22,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: '0.76rem', fontWeight: 900, textTransform: 'uppercase', color: '#EA580C' }}>
              Backup Driver Earnings Earned
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 900, color: '#F97316', fontFamily: 'var(--font-display)' }}>
              ₹{floaterTotal}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-heading)' }}>
              Active Backup Routes: {assignedFloaterRoutes.length}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Completed Backup Drops: {floaterTripCredits.length} • Diwali Bonus Eligible 🪔
            </div>
          </div>
        </div>
      </div>

      <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 12, color: 'var(--text-heading)' }}>
        New Backup Driver Approvals ({floaterApprovalRoutes.length})
      </h4>
      {floaterApprovalRoutes.length === 0 ? (
        <div className="card" style={{ padding: 22, marginBottom: 24, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          No open Backup Driver standby slots waiting right now.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: 16, marginBottom: 28 }}>
          {floaterApprovalRoutes.map((req) => (
            <div key={req.id} className="card" style={{ padding: 18, border: '1.5px solid rgba(249,115,22,0.35)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 800, color: '#EA580C', fontSize: '0.82rem' }}>{req.subscriptionPlan}</span>
                <span style={{ fontWeight: 900, color: '#15803D' }}>₹{Math.round((req.dailyRate || 42) * 0.85)}/day</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                <div><strong>Student:</strong> {req.studentName} → {req.schoolName}</div>
                <div><strong>Pickup:</strong> {req.pickupAddress} • Bell: {req.lunchTime}</div>
                <div><strong>Start Date:</strong> {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : 'Next School Day'}</div>
              </div>
              <button
                type="button"
                disabled={!isOnline || !isVerified}
                onClick={() => onAcceptFloater(req.id)}
                className="btn-orange"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <ShieldCheck size={16} /> Accept as Backup Driver
              </button>
            </div>
          ))}
        </div>
      )}

      <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 12, color: 'var(--text-heading)' }}>
        Backup Driver Delivery &amp; Earnings History ({floaterTripCredits.length})
      </h4>
      {floaterTripCredits.length === 0 ? (
        <div className="card" style={{ padding: 22, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
          No Backup Driver step-in deliveries completed yet. When you cover for a Main Driver, the student name and Backup Driver payout appear here.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {floaterTripCredits.map((item, idx) => (
            <div key={item.orderId || idx} className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 800, color: 'var(--text-heading)' }}>
                  {item.studentName} <span style={{ color: '#EA580C', fontSize: '0.74rem' }}>(BACKUP DRIVER COVER)</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {item.schoolName} • {item.dateIso}
                </div>
              </div>
              <div style={{ fontWeight: 900, color: '#15803D' }}>+₹{item.amount}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Tab: Completed Daily (3 PM - 9 PM Review) & Interactive Monthly Date-Picker Reports.
 */
export const DriverReportsTab = ({ tripCredits = [] }) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const todayCompleted = useMemo(
    () => tripCredits.filter((c) => c.dateIso === todayIso),
    [tripCredits, todayIso]
  );

  const selectedDayTrips = useMemo(
    () => tripCredits.filter((c) => c.dateIso === selectedDate),
    [tripCredits, selectedDate]
  );

  const distinctMonthDates = useMemo(() => {
    const monthPrefix = selectedDate.slice(0, 7);
    return Array.from(new Set(tripCredits.filter((c) => c.dateIso.startsWith(monthPrefix)).map((c) => c.dateIso))).sort().reverse();
  }, [tripCredits, selectedDate]);

  const selectedDayTotal = selectedDayTrips.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const accruedDiwaliBonus = useMemo(() => {
    return tripCredits.reduce((sum, c) => {
      const rate = c.roleSlot === 'FLOATER' ? 0.08 : 0.05;
      return sum + Math.round((Number(c.amount) || 0) * rate);
    }, 0);
  }, [tripCredits]);

  return (
    <div className="reveal">
      <h3 style={{ fontSize: '1.65rem', fontFamily: 'var(--font-display)', marginBottom: 8, color: 'var(--text-heading)' }}>
        📊 Daily (3–9 PM) Completed List &amp; Monthly Reports
      </h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
        Every Gate-OTP verified delivery updates here automatically. Review today&apos;s completed students (3:00 PM–9:00 PM) or click any date for monthly reports.
      </p>

      <div className="card" style={{ padding: 18, marginBottom: 20, border: '1.5px solid rgba(245,158,11,0.45)', background: 'rgba(245,158,11,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: '0.74rem', fontWeight: 900, textTransform: 'uppercase', color: '#D97706' }}>
            🪔 Yearly Diwali Bonus Accrued (Locked Until Diwali Date)
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
            5% per Main ride + 8% per Backup Driver ride (funded from 15% platform margin — zero company loss). Visible in Reports all year; credited to App Wallet &amp; claimable only on Diwali date.
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#D97706', fontFamily: 'var(--font-display)' }}>
            ₹{accruedDiwaliBonus}
          </div>
          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#B45309' }}>🔒 Claimable on Diwali</span>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginBottom: 24, border: '1.5px solid rgba(16,185,129,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Clock size={18} color="#10B981" />
          <strong style={{ fontSize: '0.96rem', color: 'var(--text-heading)' }}>
            Today&apos;s Completed Students ({todayCompleted.length}) — Evening Review (3 PM – 9 PM)
          </strong>
        </div>
        {todayCompleted.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            No Gate-OTP deliveries completed today ({todayIso}) yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {todayCompleted.map((c, i) => (
              <div key={c.orderId || i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', padding: '8px 10px', borderRadius: 10, background: 'rgba(16,185,129,0.06)' }}>
                <span><CheckCircle2 size={14} color="#10B981" style={{ verticalAlign: 'middle', marginRight: 6 }} /><strong>{c.studentName}</strong> ({c.roleSlot}) — {c.schoolName}</span>
                <strong style={{ color: '#15803D' }}>+₹{c.amount}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} color="#0D9488" />
            <strong style={{ color: 'var(--text-heading)' }}>Monthly Report — Pick Any Date:</strong>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="field-input"
            style={{ width: 'auto' }}
          />
        </div>

        {distinctMonthDates.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {distinctMonthDates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 99,
                  border: selectedDate === d ? 'none' : '1px solid var(--border-light)',
                  background: selectedDate === d ? '#0D9488' : 'transparent',
                  color: selectedDate === d ? '#FFF' : 'var(--text-muted)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {d}
              </button>
            ))}
          </div>
        )}

        <div style={{ fontSize: '0.86rem', marginBottom: 12, color: 'var(--text-muted)' }}>
          Deliveries on <strong>{selectedDate}</strong>: <strong>{selectedDayTrips.length}</strong> • Total Earned: <strong style={{ color: '#15803D' }}>₹{selectedDayTotal}</strong>
        </div>

        {selectedDayTrips.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            No deliveries recorded on {selectedDate}.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedDayTrips.map((c, idx) => (
              <div key={c.orderId || idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-light)' }}>
                <div>
                  <strong>{c.studentName}</strong> ({c.roleSlot}) • {c.schoolName}
                </div>
                <strong style={{ color: '#15803D' }}>+₹{c.amount}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Permanent Tab: Driver Guide, Per-Day Rates, Floater Policy, Tiffin Care & Fine Rules.
 */
export const DriverGuideTab = () => (
  <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <div>
      <h3 style={{ fontSize: '1.65rem', fontFamily: 'var(--font-display)', marginBottom: 6, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <BookOpen size={22} color="#0D9488" /> Permanent Driver Guide, Rates &amp; Safety Rules
      </h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>
        Always available here for quick reference on daily payouts, Floater rules, yearly Diwali bonuses, tiffin handling, and fine policies.
      </p>
    </div>

    <div className="card" style={{ padding: 22 }}>
      <h4 style={{ margin: '0 0 12px 0', color: '#0D9488' }}>1. Per-Day Driver Rates (85% Rider Share) &amp; Backup Driver Pay</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 12, fontSize: '0.84rem' }}>
        <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border-light)' }}>
          <strong>5-Day Trial Pass:</strong> ₹43/day<br /><span style={{ color: 'var(--text-muted)' }}>Base ₹50/day × 85%</span>
        </div>
        <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border-light)' }}>
          <strong>20-Day Standard:</strong> ₹36/day<br /><span style={{ color: 'var(--text-muted)' }}>Base ₹42/day × 85%</span>
        </div>
        <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border-light)' }}>
          <strong>60-Day Quarterly Std:</strong> ₹32/day<br /><span style={{ color: 'var(--text-muted)' }}>Base ₹38/day × 85%</span>
        </div>
        <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border-light)' }}>
          <strong>20-Day VIP / 60-Day Prem:</strong> ₹49 / ₹41/day<br /><span style={{ color: 'var(--text-muted)' }}>Solo 1:1 + ₹7/km extra (&gt;3 km)</span>
        </div>
      </div>
      <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: 12, marginBottom: 0 }}>
        <strong>Backup Driver Rate &amp; Yearly Diwali Bonus 🪔:</strong> A driver can never be both Main &amp; Backup Driver on the same child (except same-family siblings at the same school). When covering as a Backup Driver, you receive the <strong>base route per-day payout</strong> and plan ahead from the Backup Driver Start Date &amp; Tomorrow Skip List. Every year on <strong>Diwali</strong>, both Main Drivers (5%) and Backup Drivers (8%) unlock their accrued <strong>Annual Completion Bonus</strong> in their App Wallet (visible in Reports all year, claimable only on/after the Diwali date).
      </p>
    </div>

    <div className="card" style={{ padding: 22 }}>
      <h4 style={{ margin: '0 0 10px 0', color: '#EA580C' }}>2. Safe Tiffin Carrying &amp; Pre-Trip Checklist</h4>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>
        <li><strong>Carry Upright in Insulated Bag:</strong> Always place tiffin boxes flat/upright inside a thermal pouch with student name &amp; school tags clearly separated.</li>
        <li><strong>Pre-Trip Vehicle &amp; Traffic Check:</strong> Check tyre pressure, brakes, fuel/charge, and live Google Maps traffic <em>before</em> leaving home so you never arrive late.</li>
        <li><strong>Multi-School Timing Check:</strong> Before accepting a new route, confirm your existing students&apos; school lunch bell timings do not clash with the new school&apos;s corridor.</li>
      </ul>
    </div>

    <div className="card" style={{ padding: 22, border: '1.5px solid rgba(239,68,68,0.35)' }}>
      <h4 style={{ margin: '0 0 10px 0', color: '#EF4444', display: 'flex', alignItems: 'center', gap: 8 }}>
        <AlertTriangle size={18} /> 3. Late Delivery, Damage Fines &amp; Anti-Bypass Policy
      </h4>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>
        <li><strong>Late Delivery (Past Lunch Bell):</strong> ₹50 deduction per unexcused late drop.</li>
        <li><strong>Tiffin Damage / Non-Delivery:</strong> ₹150–₹500 deduction (up to container replacement value) + account review.</li>
        <li><strong>No Off-App Cash / Direct Contact Deals:</strong> LunchMate is not responsible for off-app arrangements or cash paid outside the app; bypassing escrow results in immediate removal.</li>
      </ul>
    </div>
  </div>
);
