/**
 * Canonical LunchMate delivery lifecycle, SLA cutoffs, and policy definitions.
 * Shared across AppStateContext, Parent/Driver/Admin portals, and services.
 */

export const ORDER_STATUSES = Object.freeze({
  WAITING_DRIVER: 'WAITING_DRIVER',
  ASSIGNED: 'ASSIGNED',
  FOOD_READY: 'FOOD_READY',
  DRIVER_EN_ROUTE_HOME: 'DRIVER_EN_ROUTE_HOME',
  AT_DOORSTEP: 'AT_DOORSTEP',
  PICKED_UP: 'PICKED_UP',
  AT_SCHOOL_GATE: 'AT_SCHOOL_GATE',
  DELIVERED: 'DELIVERED',
});

export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUSES.WAITING_DRIVER]: 'Waiting for Driver',
  [ORDER_STATUSES.ASSIGNED]: 'Driver Assigned',
  [ORDER_STATUSES.FOOD_READY]: 'Food Ready (OTP Issued)',
  [ORDER_STATUSES.DRIVER_EN_ROUTE_HOME]: 'En Route to Doorstep',
  [ORDER_STATUSES.AT_DOORSTEP]: 'Driver at Doorstep',
  [ORDER_STATUSES.PICKED_UP]: 'Picked Up — En Route to School',
  [ORDER_STATUSES.AT_SCHOOL_GATE]: 'At School Gate (Gate OTP)',
  [ORDER_STATUSES.DELIVERED]: 'Delivered Safely',
});

const LEGACY_STATUS_MAP = Object.freeze({
  WAITING_DRIVER: ORDER_STATUSES.WAITING_DRIVER,
  NOTIFIED_TO_DRIVER: ORDER_STATUSES.WAITING_DRIVER,
  NOTIFIEDTODRIVER: ORDER_STATUSES.WAITING_DRIVER,
  ASSIGNED: ORDER_STATUSES.ASSIGNED,
  DRIVER_ASSIGNED: ORDER_STATUSES.ASSIGNED,
  FOOD_READY: ORDER_STATUSES.FOOD_READY,
  DRIVER_EN_ROUTE_HOME: ORDER_STATUSES.DRIVER_EN_ROUTE_HOME,
  DRIVER_EN_ROUTE: ORDER_STATUSES.DRIVER_EN_ROUTE_HOME,
  EN_ROUTE: ORDER_STATUSES.DRIVER_EN_ROUTE_HOME,
  EN_ROUTE_HOME: ORDER_STATUSES.DRIVER_EN_ROUTE_HOME,
  AT_DOORSTEP: ORDER_STATUSES.AT_DOORSTEP,
  ARRIVED_AT_DOORSTEP: ORDER_STATUSES.AT_DOORSTEP,
  PICKED_UP: ORDER_STATUSES.PICKED_UP,
  IN_TRANSIT: ORDER_STATUSES.PICKED_UP,
  AT_SCHOOL_GATE: ORDER_STATUSES.AT_SCHOOL_GATE,
  ARRIVED_AT_SCHOOL_GATE: ORDER_STATUSES.AT_SCHOOL_GATE,
  DELIVERED: ORDER_STATUSES.DELIVERED,
  DELIVERED_SAFELY: ORDER_STATUSES.DELIVERED,
});

/**
 * Normalizes legacy, snake_case, or display-label order statuses into canonical ORDER_STATUSES.
 * @param {string} status
 * @returns {string}
 */
export function normalizeOrderStatus(status) {
  if (!status || typeof status !== 'string') return ORDER_STATUSES.WAITING_DRIVER;
  const trimmed = status.trim();
  if (ORDER_STATUSES[trimmed]) return trimmed;
  const key = trimmed.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return LEGACY_STATUS_MAP[key] || ORDER_STATUSES.WAITING_DRIVER;
}

export function getOrderStatusLabel(status) {
  const canonical = normalizeOrderStatus(status);
  return ORDER_STATUS_LABELS[canonical] || canonical;
}

export function isOrderTerminal(status) {
  return normalizeOrderStatus(status) === ORDER_STATUSES.DELIVERED;
}

/** Driver receives 85% of per-trip fare upon verified School Gate OTP completion. */
export const RIDER_SHARE_RATIO = 0.85;

/** Lateral deviation from the Home->School corridor that triggers an off-route safety alert. */
export const OFF_ROUTE_THRESHOLD_METERS = 400;

/** Leave requests for tomorrow lock at 9:00 PM (21:00) local time the night before. */
export const LEAVE_CUTOFF_HOUR = 21;

/** Recommended minimum buffer before lunch bell when marking tiffin food ready. */
export const FOOD_READY_MIN_BUFFER_MINUTES = 45;

/** Mandatory Terms & Conditions policy disclosures required prior to billing/routing actions. */
export const TERMS_POLICIES = Object.freeze({
  escrow: {
    id: 'escrow',
    title: 'LunchMate Subscription, Escrow & Safety Terms',
    summary:
      'Monthly & weekly plans assign one verified primary driver after route confirmation (1-week trial). Wallet credits deduct ONLY after 4-digit School Gate OTP verification. Holiday leaves must be submitted before 9:00 PM the night prior for automatic ₹ credit.',
    bullets: [
      'Your assigned driver receives 85% payout per completed delivery strictly after School Gate OTP verification.',
      'Missed/cancelled rides when the primary driver is unavailable are automatically routed to a verified backup rider.',
      'Leave requests for tomorrow close at 9:00 PM local time; approved leaves credit the daily pass rate to your wallet.',
    ],
  },
  emergency: {
    id: 'emergency',
    title: 'Emergency Single-Day Tiffin Dispatch Terms',
    summary:
      'Emergency one-day bookings dispatch the nearest verified online rider without changing your recurring monthly schedule.',
    bullets: [
      'Distance pricing uses your verified Doorstep GPS to School Gate corridor.',
      'Dual 4-digit Pickup OTP (doorstep) and Gate OTP (school security) are mandatory to complete delivery.',
    ],
  },
  schoolEdit: {
    id: 'schoolEdit',
    title: 'School Route Change & Pricing Recalculation Terms',
    summary:
      'Changing your child’s school recalculates door-to-gate corridor distance and updates active driver route matching.',
    bullets: [
      'Custom unlisted schools enter Admin review before permanent campus coordinates are locked.',
      'Lunch time updates notify your assigned driver prior to the next scheduled school day.',
    ],
  },
  holidayPause: {
    id: 'holidayPause',
    title: 'Holiday Leave & Cutoff Terms',
    summary:
      'Schedule school holidays or planned absences in advance to skip next-day pickup and credit your LunchMate wallet.',
    bullets: [
      'Cutoff Rule: Leaves for tomorrow must be placed before 9:00 PM tonight. Same-day cancellations are not eligible for wallet credit.',
      'Cancelled mornings are automatically added to your assigned driver’s Next-Day Skip List.',
    ],
  },
});

/** Generates a fresh randomized 4-digit OTP (1000–9999) for pickup or school gate handover. */
export function generateFourDigitOtp() {
  return String(Math.floor(1000 + Math.random() * 9000));
}
