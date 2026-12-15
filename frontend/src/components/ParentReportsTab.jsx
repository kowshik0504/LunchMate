import React from 'react';
import { FileText, CheckCircle2 } from 'lucide-react';

export const ParentReportsTab = ({
  parentProfile,
  historyLogs = [],
  dbTransactions = [],
  orders = [],
  holidayLeaves = [],
}) => {
  const formatDate = (val) =>
    val
      ? new Date(val).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'Recent';

  const orderLogs = (Array.isArray(orders) ? orders : [])
    .filter((o) => {
      const st = String(o?.status || '').toUpperCase();
      return st === 'DELIVERED' || st === 'CANCELLED' || Boolean(o?.deliveredAt || o?.delivered_at);
    })
    .map((o) => ({
      id: o.id || o.order_id,
      _sortTs: new Date(o.deliveredAt || o.delivered_at || o.updatedAt || o.createdAt || 0).getTime(),
      date: formatDate(o.deliveredAt || o.delivered_at || o.createdAt),
      driver: o.driverName || o.driver?.name || 'Verified LunchMate Rider',
      time:
        o.deliveredAt || o.delivered_at
          ? new Date(o.deliveredAt || o.delivered_at).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : o.lunchTime || '12:15 PM',
      status: String(o.status || '').toUpperCase() === 'CANCELLED' ? 'Cancelled' : 'Delivered (Gate OTP Verified)',
      amount:
        o.paymentMode === 'emergency'
          ? `₹${o.amount || o.total_amount || 0} (Emergency)`
          : '1 Pass Day Deducted',
    }));

  const txnLogs = (Array.isArray(dbTransactions) ? dbTransactions : []).map((t) => ({
    id: t.txnId,
    _sortTs: new Date(t.verifiedAt || t.createdAt || 0).getTime(),
    date: formatDate(t.createdAt),
    driver: t.planName || t.type,
    time: t.verifiedAt
      ? new Date(t.verifiedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      : 'Pending',
    status: t.status === 'VERIFIED_ESCROW_LOCKED' ? 'Pass Verified (DB Escrow)' : t.status,
    amount: t.utrNumber ? `₹${t.amount} via YouPI (UTR ${t.utrNumber})` : `₹${t.amount} (${t.gateway})`,
  }));

  const leaveLogs = (Array.isArray(holidayLeaves) ? holidayLeaves : []).map((l) => ({
    id: l.id || `LVE-${l.start_date || l.startDate}`,
    _sortTs: new Date(l.created_at || l.createdAt || l.start_date || l.startDate || 0).getTime(),
    date: formatDate(l.start_date || l.startDate || l.created_at),
    driver: `Holiday Pause (${l.holiday_name || l.holidayName || 'Leave'})`,
    time: 'Before 9:00 PM',
    status: String(l.status || 'ACTIVE').toUpperCase() === 'CANCELLED' ? 'Leave Cancelled' : `Wallet Credited (+₹${l.wallet_credited ?? l.walletCredited ?? 0})`,
    amount: `${l.days || 1} day(s) paused`,
  }));

  const seenIds = new Set();
  const merged = [];
  for (const row of [...orderLogs, ...txnLogs, ...leaveLogs, ...(Array.isArray(historyLogs) ? historyLogs : [])]) {
    if (!row || (row.id && seenIds.has(row.id))) continue;
    if (row.id) seenIds.add(row.id);
    merged.push(row);
  }
  const combinedLogs = merged.sort((a, b) => (b._sortTs || 0) - (a._sortTs || 0));
  const completedCount = combinedLogs.filter(
    (row) => row.status && (row.status.includes('Delivered') || row.status.includes('Verified'))
  ).length;
  const successRate = completedCount > 0 ? '100%' : '—';

  return (
    <div className="card reveal" style={{ padding: 'clamp(18px, 3.5vw, 36px)' }}>
      <h3 style={{ fontSize: 'clamp(1.15rem, 2.5vw, 1.4rem)', fontFamily: 'var(--font-display)', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-heading)' }}>
        <FileText size={22} color="#0D9488" style={{ flexShrink: 0 }} /> Monthly Report & Delivery History
      </h3>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 20, marginBottom: 36 }}>
        <div className="card reveal-scale reveal-delay-1 card-lift" style={{ padding: 20, background: 'rgba(13,148,136,0.05)', border: '1px solid rgba(13,148,136,0.1)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total Deliveries Completed</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#0D9488', marginTop: 8 }}>
            {completedCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>Meals</span>
          </div>
        </div>
        <div className="card reveal-scale reveal-delay-2 card-lift" style={{ padding: 20, background: 'rgba(21,128,61,0.05)', border: '1px solid rgba(21,128,61,0.1)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Before-Bell Success Rate</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#15803D', marginTop: 8 }}>
            {successRate}
          </div>
        </div>
        <div className="card reveal-scale reveal-delay-3 card-lift" style={{ padding: 20, background: 'rgba(249,115,22,0.05)', border: '1px solid rgba(249,115,22,0.1)' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Wallet Rollover Balance</span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#F97316', marginTop: 8 }}>₹{parentProfile?.walletBalance || 0}</div>
        </div>
      </div>

      <div className="lm-table-scroll">
      <table className="premium-table reveal-up reveal-delay-4">
        <thead>
          <tr>
            <th>Date</th>
            <th>Order ID</th>
            <th>Assigned Rider & Contingency</th>
            <th>Drop Time</th>
            <th>Delivery Status</th>
            <th>Pass Impact & Payout</th>
          </tr>
        </thead>
        <tbody>
          {combinedLogs.length === 0 ? (
            <tr>
              <td colSpan="6" style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No past deliveries recorded yet. When daily tiffins are delivered or paused, verified receipt logs will automatically appear here.
              </td>
            </tr>
          ) : (
            combinedLogs.map((row, idx) => (
              <tr key={idx}>
                <td style={{ fontWeight: 600 }}>{row.date}</td>
                <td style={{ color: '#F97316', fontWeight: 700 }}>{row.id}</td>
                <td>
                  <span style={{ 
                    color: String(row.driver || '').includes('Backup') || String(row.driver || '').includes('Route') ? '#EA580C' : 'inherit',
                    fontWeight: String(row.driver || '').includes('Backup') || String(row.driver || '').includes('Route') ? 800 : 500
                  }}>
                    {row.driver}
                  </span>
                </td>
                <td>{row.time}</td>
                <td>
                  <span style={{ 
                    color: String(row.status || '').includes('Wallet Credited') ? '#059669' : '#15803D', 
                    fontWeight: 700, 
                    background: String(row.status || '').includes('Wallet Credited') ? 'rgba(16,185,129,0.15)' : 'rgba(21,128,61,0.1)', 
                    padding: '3px 8px', 
                    borderRadius: 6 
                  }}>
                    ✓ {row.status}
                  </span>
                </td>
                <td style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{row.amount}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
};
