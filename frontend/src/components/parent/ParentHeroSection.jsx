import React from 'react';
import {
  Sparkles, User, ShieldCheck, Calendar, Clock, School, Compass, ExternalLink,
  ArrowRight, Navigation, Utensils, CheckCircle2, Home, Zap, BarChart3, Wallet,
  Phone, Lock, Sun, Moon
} from 'lucide-react';
import { ORDER_STATUSES, normalizeOrderStatus } from '../../utils/deliveryConstants';
import { GlassCard, ProgressRing, Stepper, TiffinIllustration } from '../ui/GoldenHourGlass';

const TAB_ITEMS = [
  { id: 'orders', label: 'Live Tracking & Active Lunch', icon: Navigation, color: '#F97316', hasLiveDot: true },
  { id: 'emergency', label: 'Emergency Lunch Request', icon: Zap, color: '#EA580C' },
  { id: 'subscription', label: 'Subscription Plans', icon: Sparkles, color: '#10B981' },
  { id: 'payments', label: 'Payments & Escrow', icon: Wallet, color: '#F59E0B' },
  { id: 'reports', label: 'Monthly Reports', icon: BarChart3, color: '#8B5CF6' },
  { id: 'parent-details', label: 'Parent Details & Pickup Hub', icon: Home, color: '#0D9488' },
];

const JOURNEY_STEPS = ['Packed', 'Driver On Way', 'Picked Up', 'At Gate', 'Delivered'];

function getGreetingPrefix() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning,';
  if (hr < 17) return 'Good afternoon,';
  return 'Good evening,';
}

function getJourneyStepIndex(orderStatus) {
  if (!orderStatus) return 0;
  if (orderStatus === ORDER_STATUSES.DELIVERED) return 4;
  if (orderStatus === ORDER_STATUSES.AT_SCHOOL_GATE) return 3;
  if (orderStatus === ORDER_STATUSES.PICKED_UP) return 2;
  if (
    orderStatus === ORDER_STATUSES.ACCEPTED ||
    orderStatus === ORDER_STATUSES.DRIVER_EN_ROUTE_HOME ||
    orderStatus === ORDER_STATUSES.AT_DOORSTEP
  ) {
    return 1;
  }
  return 0;
}

/**
 * Golden Hour Glass Bento Hero:
 * Greeting, Lunch Mission Control (5-step journey + 60px primary CTA),
 * Student Card, Plan Ring Card, 3D Tiffin Stack, Holiday Clay Switch, and Tab Pills.
 */
export const ParentHeroSection = ({
  darkMode,
  parentProfile,
  hasActiveSubscription,
  pendingCharge,
  activeOrder,
  activeTab,
  setActiveTab,
  setShowTour,
  handleQuickFoodReady,
  holidayPauseConfig,
  handleToggleHolidayPause,
  hubVillage,
}) => {
  const orderStatus = activeOrder ? normalizeOrderStatus(activeOrder.status) : null;
  const journeyIndex = getJourneyStepIndex(orderStatus);
  const isRouteConfirmed = Boolean(
    parentProfile?.routeConfirmedByDriver ||
      parentProfile?.assignedDriverId ||
      parentProfile?.mainDriver
  );
  const mainDriverName =
    parentProfile?.mainDriver?.name ||
    parentProfile?.assignedDriverName ||
    activeOrder?.driverName ||
    null;
  const mainDriverPhone =
    parentProfile?.mainDriver?.phone ||
    parentProfile?.assignedDriverPhone ||
    activeOrder?.driverPhone ||
    '';
  const backupDriverName =
    parentProfile?.floaterDriver?.name || parentProfile?.backupDriver?.name || null;

  const remainingDays = Math.max(0, Number(parentProfile?.passRemainingDays) || 0);
  const planMaxDays = parentProfile?.selectedPlanId?.includes('quarterly')
    ? 60
    : parentProfile?.selectedPlanId === 'weekly'
      ? 5
      : 20;

  const canMarkFoodReady =
    hasActiveSubscription && isRouteConfirmed && !holidayPauseConfig?.enabled && !activeOrder;
  const disabledReason = !hasActiveSubscription
    ? 'Activate a LunchMate pass to unlock daily dispatch'
    : !isRouteConfirmed
      ? 'Waiting for Main Driver to accept your route'
      : holidayPauseConfig?.enabled
        ? 'Holiday Auto-Pause is active for tomorrow'
        : activeOrder
          ? `Today's tiffin is already in progress (${activeOrder.status})`
          : '';

  return (
    <>
      {/* Top Greeting Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24, marginTop: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
            <div className="section-badge reveal" style={{ margin: 0 }}>
              Parent Portal
            </div>
            <button
              type="button"
              onClick={() => setShowTour(true)}
              className="glass--clay"
              style={{
                background: darkMode ? 'rgba(249,115,22,0.16)' : 'rgba(255,255,255,0.8)',
                border: '1px solid rgba(249,115,22,0.35)',
                color: '#F97316',
                borderRadius: 9999,
                padding: '5px 14px',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={13} />
              <span>Platform Tour &amp; Guide</span>
            </button>
          </div>
          <h1 className="reveal reveal-delay-1" style={{ fontSize: 'clamp(2.1rem, 4.8vw, 3.6rem)', margin: 0, lineHeight: 1.06 }}>
            {getGreetingPrefix()}{' '}
            <span className="grad-saffron italic-serif">{parentProfile?.parentName || 'Parent'}.</span>
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            className="glass--inset"
            style={{
              padding: '6px 12px',
              borderRadius: 9999,
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#0D9488',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <CheckCircle2 size={13} /> MOBILE VERIFIED
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('parent-details')}
            className="glass--clay"
            style={{
              background: darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
              color: '#F97316',
              border: '1px solid rgba(249,115,22,0.3)',
              fontSize: '0.76rem',
              padding: '6px 14px',
              borderRadius: 9999,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Home size={13} />
            <span>{hubVillage || parentProfile?.addressDetails?.areaVillage || 'Pickup Hub'}</span>
            {parentProfile?.distanceKm ? <span className="lm-mono">({parentProfile.distanceKm} km)</span> : null}
            <ArrowRight size={12} />
          </button>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="lm-bento-grid" style={{ marginBottom: 28 }}>
        {/* HERO CARD: Lunch Mission Control */}
        <GlassCard accent="parent" className="lm-bento-hero" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#F97316' }}>
                Lunch Mission Control
              </div>
              <h2 style={{ fontSize: 'clamp(1.35rem, 2.2vw, 1.75rem)', margin: '4px 0 0 0' }}>
                {activeOrder ? `Order ${activeOrder.id}` : isRouteConfirmed ? 'Ready for Today’s Tiffin' : 'Awaiting Main Driver Match'}
              </h2>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                School Bell ETA
              </div>
              <div className="lm-mono" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', fontWeight: 800, color: '#0D9488', lineHeight: 1.05 }}>
                {parentProfile?.lunchTime || '12:30 PM'}
              </div>
            </div>
          </div>

          <Stepper steps={JOURNEY_STEPS} activeIndex={journeyIndex} />

          {/* Driver Row */}
          <div className="glass--inset" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                background: mainDriverName ? 'var(--grad-driver)' : 'rgba(148,163,184,0.25)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: '0.95rem',
              }}>
                {mainDriverName ? mainDriverName.slice(0, 2).toUpperCase() : '⏳'}
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                  {mainDriverName ? `Main Driver: ${mainDriverName}` : 'Searching for Verified Main Driver'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {mainDriverName
                    ? `${parentProfile?.mainDriver?.vehicleModel || parentProfile?.assignedDriverVehicle || 'Verified Two-Wheeler'} • Backup: ${backupDriverName || 'Searching'}`
                    : 'Your paid route is live for nearby verified drivers.'}
                </div>
              </div>
            </div>
            {mainDriverPhone && (
              <a
                href={`tel:${mainDriverPhone}`}
                className="glass--clay"
                style={{
                  padding: '8px 14px',
                  borderRadius: 9999,
                  background: 'rgba(13,148,136,0.14)',
                  color: '#0D9488',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Phone size={14} /> Call Driver
              </a>
            )}
          </div>

          {/* Primary 60px CTA */}
          <div>
            <button
              type="button"
              onClick={handleQuickFoodReady}
              disabled={!canMarkFoodReady}
              className="lm-mission-cta"
            >
              <Utensils size={19} />
              <span>
                {canMarkFoodReady
                  ? 'Pack Tiffin & Mark "Food Ready"'
                  : activeOrder
                    ? `Live Delivery Active (${activeOrder.status})`
                    : 'Pack Tiffin & Mark "Food Ready"'}
              </span>
              <ArrowRight size={17} />
            </button>
            {!canMarkFoodReady && disabledReason && (
              <div style={{ fontSize: '0.75rem', color: '#D97706', fontWeight: 700, marginTop: 8, textAlign: 'center' }}>
                {disabledReason}
              </div>
            )}
          </div>
        </GlassCard>

        {/* SIDE COLUMN: Student + Plan Ring + 3D Tiffin & Holiday Clay Switch */}
        <div className="lm-bento-side">
          {/* Student Card */}
          <GlassCard id="student-school-record-card" accent="driver" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <div style={{
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  padding: 2.5,
                  background: 'var(--grad-parent)',
                  flexShrink: 0,
                }}>
                  <div style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: darkMode ? '#0F172A' : '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#F97316',
                  }}>
                    <User size={20} />
                  </div>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.12rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                      {parentProfile?.studentName || 'Not Enrolled'}
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '2px 8px', borderRadius: 9999, background: 'rgba(249,115,22,0.14)', color: '#F97316' }}>
                      {parentProfile?.studentClass || 'Class'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <School size={13} color="#0D9488" />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {parentProfile?.schoolName || 'Partner School'}
                    </span>
                  </div>
                </div>
              </div>
              <span
                title={`Permanent DOB Record: ${parentProfile?.studentDob || 'Not Provided'}`}
                className="glass--inset"
                style={{ padding: '4px 9px', borderRadius: 9999, fontSize: '0.7rem', fontWeight: 800, color: '#10B981', display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
              >
                <Lock size={11} /> Verified
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-light)', fontSize: '0.76rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                Bell: <strong className="lm-mono" style={{ color: '#F97316' }}>{parentProfile?.lunchTime || '12:30 PM'}</strong>
              </span>
              <a
                href={parentProfile?.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((parentProfile?.schoolName || 'School') + ', Tamil Nadu')}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#0D9488', fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <Compass size={13} /> Gate GPS <ExternalLink size={11} />
              </a>
            </div>
          </GlassCard>

          {/* Plan Card with Radial Ring */}
          <GlassCard
            accent="success"
            onClick={() => setActiveTab(hasActiveSubscription ? 'subscription' : pendingCharge ? 'payments' : 'subscription')}
            style={{ padding: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              <ProgressRing value={remainingDays} max={planMaxDays} size={68} />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', fontWeight: 900, color: hasActiveSubscription ? '#10B981' : '#F59E0B', textTransform: 'uppercase' }}>
                  <ShieldCheck size={12} /> {hasActiveSubscription ? 'Paid & Covered' : pendingCharge ? 'Payment Pending' : 'No Active Pass'}
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-heading)', marginTop: 2 }}>
                  {parentProfile?.subscriptionPlan || 'Choose a LunchMate Pass'}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Main: {mainDriverName || 'Searching'} • Backup: {backupDriverName || 'Searching'}
                </div>
              </div>
            </div>
          </GlassCard>

          {/* 3D Tiffin + Parent Details Box */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'stretch' }}>
            <GlassCard accent="wallet" style={{ padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TiffinIllustration />
            </GlassCard>
            <GlassCard
              accent="driver"
              clay
              onClick={() => setActiveTab('parent-details')}
              style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 900, textTransform: 'uppercase', color: '#0D9488' }}>
                  Parent Details
                </span>
                <Home size={15} color="#0D9488" />
              </div>
              <div>
                <div style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                  {parentProfile?.parentName || 'Parent'}
                </div>
                <div className="lm-mono" style={{ fontSize: '0.75rem', color: '#0D9488', fontWeight: 700 }}>
                  +91 {parentProfile?.parentPhone || 'Registered'}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.35 }}>
                  {hubVillage || parentProfile?.addressDetails?.areaVillage || parentProfile?.deliveryAddress || 'Doorstep Hub'}
                  {parentProfile?.distanceKm ? ` • ${parentProfile.distanceKm} km` : ''}
                </div>
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#F97316', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Edit Hub &amp; Details <ArrowRight size={12} />
              </div>
            </GlassCard>
          </div>
        </div>
      </div>

      {/* Tab Navigation Pills */}
      <div className="lm-tab-bar" style={{ marginBottom: 28 }}>
        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={isActive ? 'glass--clay' : 'glass'}
              style={{
                background: isActive ? 'var(--grad-parent)' : undefined,
                border: isActive ? 'none' : undefined,
                color: isActive ? '#FFFFFF' : (darkMode ? 'rgba(255,255,255,0.82)' : '#334155'),
                padding: '10px 18px',
                borderRadius: 9999,
                fontSize: '0.86rem',
                fontFamily: 'var(--font-ui)',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                whiteSpace: 'nowrap',
                boxShadow: isActive ? '0 10px 26px rgba(249,115,22,0.34)' : 'none',
              }}
            >
              <Icon size={15} color={isActive ? '#FFFFFF' : tab.color} />
              <span>{tab.label}</span>
              {tab.hasLiveDot && (
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 8px #10B981' }} />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
};
