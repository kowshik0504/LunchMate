/**
 * Canonical LunchMate Subscription Plans & Server-Side Pricing Engine.
 * Mirrors frontend PLANS_CATALOG so payment totals and escrow wallet deductions
 * are always computed authoritatively on the backend.
 */
const PLANS_CATALOG = [
  {
    id: 'weekly',
    name: '5-Day Trial Pass (Starter Week)',
    days: 5,
    basePricePerDay: 50,
    tier: 'trial',
  },
  {
    id: 'monthly',
    name: '20-Day Standard Pass (Batched Route)',
    days: 20,
    basePricePerDay: 42,
    tier: 'standard',
  },
  {
    id: 'vip',
    name: '20-Day Premium VIP Pass (Dedicated 1:1)',
    days: 20,
    basePricePerDay: 58,
    tier: 'vip',
  },
  {
    id: 'quarterly_standard',
    name: '60-Day Quarterly Standard Pass (Main + Backup Driver)',
    days: 60,
    basePricePerDay: 38,
    tier: 'quarterly_standard',
    emergencyPasses: 5,
  },
  {
    id: 'quarterly_premium',
    name: '60-Day Quarterly Premium Pass (Solo 1:1 + Backup Driver)',
    days: 60,
    basePricePerDay: 48,
    tier: 'quarterly_premium',
    emergencyPasses: 5,
  },
];

function resolvePlan({ planId, planName }) {
  if (planId) {
    const normalizedId = String(planId).trim().toLowerCase();
    const mappedId = normalizedId === 'quarterly' ? 'quarterly_standard' : normalizedId;
    const byId = PLANS_CATALOG.find(
      (p) => p.id.toLowerCase() === mappedId
    );
    if (byId) return byId;
  }
  if (planName) {
    const normalized = String(planName).trim().toLowerCase();
    const byName = PLANS_CATALOG.find(
      (p) => p.name.toLowerCase() === normalized || p.name.toLowerCase().includes(normalized)
    );
    if (byName) return byName;
  }
  return null;
}

function calculateAuthoritativeBreakdown({ plan, distanceKm = 3.0, walletBalance = 0 }) {
  const safeDistance = Math.max(0.5, Number.isFinite(Number(distanceKm)) ? Number(distanceKm) : 3.0);
  const extraKm = Math.max(0, safeDistance - 3.0);
  const distanceSurcharge = Math.round(extraKm * 8);
  const effectiveDailyRate = plan.basePricePerDay + distanceSurcharge;
  const grossTotal = effectiveDailyRate * plan.days;
  const driverShareTotal = Math.round(grossTotal * 0.85);
  const platformShareTotal = grossTotal - driverShareTotal;
  const safeWallet = Math.max(0, Math.floor(Number(walletBalance) || 0));
  const walletCreditUsed = Math.min(safeWallet, grossTotal);
  const finalPayable = Math.max(0, grossTotal - walletCreditUsed);

  return {
    totalDistance: Number(safeDistance.toFixed(1)),
    extraKm: Number(extraKm.toFixed(1)),
    distanceSurcharge,
    effectiveDailyRate,
    grossTotal,
    driverShareTotal,
    platformShareTotal,
    walletAvailable: safeWallet,
    walletCreditUsed,
    finalPayable,
  };
}

module.exports = {
  PLANS_CATALOG,
  resolvePlan,
  calculateAuthoritativeBreakdown,
};
