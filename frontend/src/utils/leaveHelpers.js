import { FOOD_READY_MIN_BUFFER_MINUTES, LEAVE_CUTOFF_HOUR } from './deliveryConstants';

/**
 * Formats a Date object into local YYYY-MM-DD without UTC timezone shift.
 * @param {Date} [date]
 * @returns {string}
 */
export function formatLocalDateIso(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns tomorrow's local calendar date in YYYY-MM-DD.
 * @param {Date} [now]
 * @returns {string}
 */
export function getTomorrowDateIso(now = new Date()) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return formatLocalDateIso(tomorrow);
}

/**
 * Enforces LunchMate's 9:00 PM previous-day leave cutoff rule.
 * Same-day leaves are rejected; tomorrow's leave is rejected at or after 21:00 local time.
 * @param {string} targetDateStr YYYY-MM-DD
 * @param {Date} [now]
 * @returns {{ allowed: boolean, reason: string, todayIso: string, tomorrowIso: string }}
 */
export function isPreviousDayLeaveAllowed(targetDateStr, now = new Date()) {
  const todayIso = formatLocalDateIso(now);
  const tomorrowIso = getTomorrowDateIso(now);

  if (!targetDateStr || typeof targetDateStr !== 'string') {
    return {
      allowed: false,
      reason: 'Please select a valid leave start date.',
      todayIso,
      tomorrowIso,
    };
  }

  const normalized = targetDateStr.slice(0, 10);
  if (normalized <= todayIso) {
    return {
      allowed: false,
      reason: 'Same-day and past-date leaves cannot be scheduled. Leaves must be requested by 9:00 PM the previous day.',
      todayIso,
      tomorrowIso,
    };
  }

  if (normalized === tomorrowIso && now.getHours() >= LEAVE_CUTOFF_HOUR) {
    return {
      allowed: false,
      reason: 'Tomorrow’s route manifest closed at 9:00 PM tonight. You can schedule leave from the day after tomorrow onward.',
      todayIso,
      tomorrowIso,
    };
  }

  return {
    allowed: true,
    reason: '',
    todayIso,
    tomorrowIso,
  };
}

/**
 * Parses e.g. "12:30 PM" or "13:15" into minutes since midnight. Defaults to 12:30 PM (750).
 * @param {string} lunchTimeStr
 * @returns {number}
 */
export function parseLunchTimeMinutes(lunchTimeStr) {
  if (!lunchTimeStr || typeof lunchTimeStr !== 'string') return 12 * 60 + 30;
  const match = lunchTimeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return 12 * 60 + 30;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3] ? match[3].toUpperCase() : null;
  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

/**
 * Formats minutes since midnight back to 12-hour clock display.
 */
function formatMinutesLabel(totalMinutes) {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const mins = String(clamped % 60).padStart(2, '0');
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mins} ${period}`;
}

/**
 * Checks whether "Food Ready" is pressed at least 45 minutes before the child's lunch bell.
 * Always permits dispatch (`allowed: true`) while surfacing an actionable SLA warning if late.
 * @param {string} lunchTimeStr
 * @param {Date} [now]
 * @returns {{ allowed: boolean, withinWindow: boolean, minutesRemaining: number, cutoffLabel: string, warning: string | null }}
 */
export function isFoodReadyWithinCutoff(lunchTimeStr, now = new Date()) {
  const lunchMinutes = parseLunchTimeMinutes(lunchTimeStr);
  const cutoffMinutes = lunchMinutes - FOOD_READY_MIN_BUFFER_MINUTES;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const minutesRemaining = lunchMinutes - nowMinutes;
  const cutoffLabel = formatMinutesLabel(cutoffMinutes);
  const withinWindow = nowMinutes <= cutoffMinutes;

  return {
    allowed: true,
    withinWindow,
    minutesRemaining,
    cutoffLabel,
    warning: withinWindow
      ? null
      : `Marked after recommended ${cutoffLabel} buffer (${Math.max(0, minutesRemaining)} min before ${lunchTimeStr || '12:30 PM'} lunch bell). Driver will prioritize express handover.`,
  };
}

/**
 * Filters active holiday leave records for tomorrow's driver skip list.
 * @param {Array} holidayLeaves
 * @param {Date} [now]
 * @returns {Array}
 */
export function getTomorrowLeaveStudents(holidayLeaves = [], now = new Date()) {
  const tomorrowIso = getTomorrowDateIso(now);
  if (!Array.isArray(holidayLeaves)) return [];

  return holidayLeaves
    .filter((leave) => {
      if (!leave || leave.status === 'CANCELLED') return false;
      const start = (leave.startDate || leave.date || '').slice(0, 10);
      const end = (leave.endDate || leave.startDate || leave.date || '').slice(0, 10);
      if (!start) return false;
      return start <= tomorrowIso && tomorrowIso <= (end || start);
    })
    .map((leave) => ({
      id: leave.id || `leave-${leave.parentPhone || 'parent'}-${tomorrowIso}`,
      studentName: leave.studentName || 'Subscribed Student',
      schoolName: leave.schoolName || 'Registered Campus',
      parentName: leave.parentName || 'Parent',
      parentPhone: leave.parentPhone || '',
      holidayName: leave.holidayName || 'Planned Leave',
      startDate: leave.startDate || tomorrowIso,
      endDate: leave.endDate || leave.startDate || tomorrowIso,
      lunchTime: leave.lunchTime || '12:30 PM',
    }));
}

/**
 * Builds the evening daily attendance check prompt for active subscribers.
 * @param {object} parentProfile
 * @param {Array} holidayLeaves
 * @param {Date} [now]
 * @param {object|null} [lastResponse]
 */
export function buildDailyAttendancePrompt(parentProfile, holidayLeaves = [], now = new Date(), lastResponse = null) {
  if (!parentProfile?.isSubscriptionPaid) return null;

  const tomorrowIso = getTomorrowDateIso(now);
  const studentName = parentProfile.studentName || 'your child';
  const schoolName = parentProfile.schoolName || 'school';
  const alreadyOnLeave = (Array.isArray(holidayLeaves) ? holidayLeaves : []).some((leave) => {
    if (!leave || leave.status === 'CANCELLED') return false;
    const start = (leave.startDate || leave.date || '').slice(0, 10);
    const end = (leave.endDate || start).slice(0, 10);
    const sameParent = !leave.parentPhone || !parentProfile.parentPhone || leave.parentPhone === parentProfile.parentPhone;
    return sameParent && start && start <= tomorrowIso && tomorrowIso <= end;
  });

  const respondedToday = Boolean(lastResponse && lastResponse.targetDate === tomorrowIso);
  const cutoffPassed = now.getHours() >= LEAVE_CUTOFF_HOUR;

  return {
    id: `attendance-${tomorrowIso}`,
    targetDate: tomorrowIso,
    studentName,
    schoolName,
    promptText: `Is ${studentName} going to school tomorrow or on leave?`,
    cutoffNote: alreadyOnLeave
      ? `Leave already logged for ${tomorrowIso} — driver pickup skipped.`
      : cutoffPassed
        ? '9:00 PM leave cutoff has passed for tomorrow; normal tiffin pickup stays active.'
        : 'Respond before 9:00 PM tonight if on leave to auto-credit your wallet.',
    isEveningWindow: now.getHours() >= 18,
    alreadyOnLeave,
    cutoffPassed,
    responded: respondedToday || alreadyOnLeave,
    choice: alreadyOnLeave ? 'leave' : (respondedToday ? lastResponse.choice : null),
  };
}
