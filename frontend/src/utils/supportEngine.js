/**
 * Swiggy/Zomato-style Hybrid Support Decision Tree & Escalation Orchestrator
 * for LunchMate (Parents, Delivery Partners, and Guests).
 */

export const QUICK_INTENT_KEYWORDS = [
  { flow: 'payment', patterns: ['refund', 'money', 'upi', 'utr', 'debited', 'wallet', 'cashback', 'payment', 'bill', 'charge', 'payout', 'settlement', 'escrow'] },
  { flow: 'quality', patterns: ['spill', 'spilled', 'leak', 'leaked', 'cold', 'tamper', 'seal', 'wrong box', 'wrong tiffin', 'swapped', 'bad food', 'damaged', 'smell'] },
  { flow: 'delay', patterns: ['where is', 'late', 'delay', 'delayed', 'eta', 'stuck', 'waiting', 'status', 'slow', 'missed bell', 'not arrived'] },
  { flow: 'otp', patterns: ['otp', 'code', 'gate', 'security', 'handover', 'pin', 'not receiving'] },
  { flow: 'address', patterns: ['address', 'school', 'transfer', 'gps', 'location', 'route', 'change address', 'pincode'] },
  { flow: 'human', patterns: ['human', 'agent', 'admin', 'manager', 'executive', 'representative', 'talk to someone', 'complaint', 'call me'] },
];

export const URGENCY_KEYWORDS = ['angry', 'worst', 'fraud', 'cheat', 'scam', 'hungry', 'missed lunch', 'emergency', 'urgent', 'complaint', 'unacceptable', 'terrible'];

export function buildSupportContext({ activeRole, parentProfile, orders = [], drivers = [], activeDriverId }) {
  const safeOrders = Array.isArray(orders) ? orders : [];
  const parentPhone = parentProfile?.parentPhone || parentProfile?.phone || parentProfile?.mobile || '';

  const parentOrders = activeRole === 'parent'
    ? safeOrders.filter((o) => {
        if (parentPhone && o.parentPhone) return o.parentPhone === parentPhone;
        if (parentPhone && o.parentId) return o.parentId === parentPhone || o.parentId === 'PARENT_USER';
        if (parentProfile?.parentName && o.parentName) return o.parentName === parentProfile.parentName;
        return !parentPhone || (!o.parentPhone && !o.parentId);
      })
    : [];

  const activeParentOrder = parentOrders.find((o) => o.status !== 'Delivered') || null;
  const latestParentOrder = activeParentOrder || parentOrders[parentOrders.length - 1] || null;

  const activeDriver = drivers.find((d) => d.id === activeDriverId) || drivers[0] || null;
  const assignedDriverOrder = activeDriver
    ? safeOrders.find((o) => o.driverId === activeDriver.id && o.status !== 'Delivered') || null
    : null;

  return {
    activeRole,
    userName: activeRole === 'driver'
      ? (activeDriver?.name || 'Driver Partner')
      : activeRole === 'admin'
        ? 'Admin'
        : (parentProfile?.parentName || 'Parent'),
    userPhone: activeRole === 'driver'
      ? (activeDriver?.phone || '')
      : parentPhone,
    parentProfile: parentProfile || {},
    parentOrders,
    activeOrder: activeRole === 'driver' ? assignedDriverOrder : activeParentOrder,
    latestOrder: activeRole === 'driver' ? assignedDriverOrder : latestParentOrder,
    activeDriver,
  };
}

export function getInitialSupportGreeting(context) {
  const { activeRole, parentProfile, activeOrder, latestOrder, activeDriver } = context;

  if (activeRole === 'driver') {
    const orderPart = activeOrder
      ? `your active assignment **${activeOrder.id}** (${activeOrder.pickupAddress} → ${activeOrder.schoolName})`
      : `your route status (${activeDriver?.isOnline ? 'Online' : 'Offline'}, Area: ${activeDriver?.area || 'Assigned Zone'})`;

    return {
      sender: 'ai',
      text: `Hi ${activeDriver?.name || 'Partner'}! I'm LunchMate Partner Care. I've linked your session to ${orderPart}. What do you need help with?`,
      attachedOrder: activeOrder || null,
      options: [
        { id: 'drv_route', label: '📍 School Gate / Pickup Location Issue' },
        { id: 'drv_otp', label: '🔑 Parent Unavailable / OTP Trouble' },
        { id: 'drv_payout', label: '💰 Payout & 85% Escrow Split' },
        { id: 'drv_kyc', label: '📄 KYC Verification / Online Status' },
        { id: 'drv_breakdown', label: '⚡ Vehicle Breakdown (Reassign Order)' },
      ],
    };
  }

  if (activeRole === 'parent') {
    const orderToShow = activeOrder || latestOrder;
    const studentLabel = parentProfile?.studentName || 'your child';
    const walletBal = parentProfile?.walletBalance || 0;

    if (orderToShow) {
      return {
        sender: 'ai',
        text: `Hi ${parentProfile?.parentName || 'Parent'}! I've pulled up Order **${orderToShow.id}** (${orderToShow.studentName || studentLabel} → ${orderToShow.schoolName || 'School'}, Status: **${orderToShow.status}**). Select an issue below for instant help:`,
        attachedOrder: orderToShow,
        options: [
          { id: 'par_delay', label: '⏱️ Where is my tiffin? / Rider delayed' },
          { id: 'par_quality', label: '🍱 Spillage, cold tiffin or seal issue' },
          { id: 'par_otp', label: '🔑 Pickup OTP / Gate handover help' },
          { id: 'par_payment', label: `💳 Wallet (₹${walletBal}), Pass & UTR / Refund` },
          { id: 'par_address', label: '📍 Address, GPS Pin or School transfer' },
          { id: 'human_handoff', label: '👤 Talk to Support Specialist' },
        ],
      };
    }

    return {
      sender: 'ai',
      text: `Hi ${parentProfile?.parentName || 'Parent'}! I'm LunchMate Care. You don't have a live delivery active right now (Wallet: **₹${walletBal}**, Pass: **${parentProfile?.subscriptionPlan || 'None selected'}**). How can I assist you?`,
      options: [
        { id: 'par_dispatch', label: '🚀 How do I dispatch today\'s tiffin?' },
        { id: 'par_payment', label: `💳 Wallet (₹${walletBal}), Pass & UTR / Refund` },
        { id: 'par_address', label: '📍 Edit Home Pickup / Transfer School' },
        { id: 'par_emergency', label: '⚡ Emergency Solo Dispatch pricing & ETA' },
        { id: 'human_handoff', label: '👤 Talk to Support Specialist' },
      ],
    };
  }

  return {
    sender: 'ai',
    text: 'Welcome to LunchMate Support! How can I help you today? Pick a quick topic or type any question below:',
    options: [
      { id: 'guest_how', label: '🍱 How home-to-school tiffin delivery works' },
      { id: 'guest_pricing', label: '💰 Pricing, Passes & 85% Driver Payout' },
      { id: 'guest_safety', label: '🔑 OTP Handshake & Zero-Hunger Guarantee' },
      { id: 'human_handoff', label: '👤 Connect with LunchMate Team' },
    ],
  };
}

export function detectPriority({ flow, subIssue, text = '' }) {
  const flowLower = String(flow || '').toLowerCase();
  const lower = `${flowLower} ${subIssue || ''} ${text || ''}`.toLowerCase();
  if (
    flowLower === 'drv_breakdown' ||
    flowLower === 'confirm_escalate_breakdown' ||
    lower.includes('breakdown') ||
    lower.includes('standby rider') ||
    lower.includes('missed') ||
    lower.includes('tamper') ||
    lower.includes('wrong tiffin') ||
    lower.includes('swapped') ||
    lower.includes('security won') ||
    URGENCY_KEYWORDS.some((kw) => lower.includes(kw))
  ) {
    return 'CRITICAL';
  }
  if (
    flowLower === 'par_quality' ||
    flowLower === 'par_payment' ||
    flowLower === 'drv_otp' ||
    flowLower === 'confirm_escalate_quality' ||
    lower.includes('spilled') ||
    lower.includes('leaked') ||
    lower.includes('quality') ||
    lower.includes('cold') ||
    lower.includes('utr') ||
    lower.includes('refund') ||
    lower.includes('payment') ||
    lower.includes('otp') ||
    lower.includes('gate')
  ) {
    return 'HIGH';
  }
  return 'NORMAL';
}

export function getPolicyHint({ category, subIssue, hasPhotoEvidence, utrRef }) {
  if (category?.includes('Spillage') || category?.includes('Quality') || subIssue?.toLowerCase().includes('spill') || subIssue?.toLowerCase().includes('cold')) {
    return hasPhotoEvidence
      ? 'Photo evidence attached — review Milton/Vaya tiffin cover or Zero-Hunger ₹100 wallet credit.'
      : 'Quality claim without photo — verify with rider & parent before issuing partial/full credit.';
  }
  if (utrRef) {
    return `Verify 12-digit UPI UTR "${utrRef}" in Razorpay/Escrow ledger & activate pass/refund.`;
  }
  if (category?.includes('Delay') || subIssue?.toLowerCase().includes('bell')) {
    return 'Check Zero-Hunger Canteen Guarantee (₹100 emergency canteen voucher if bell missed).';
  }
  if (category?.includes('Breakdown') || subIssue?.toLowerCase().includes('reassign')) {
    return 'URGENT: Reassign active box immediately to standby corridor buddy / solo floater.';
  }
  if (category?.includes('OTP') || category?.includes('Gate')) {
    return 'Confirm child name, class & Gate 2 security desk handover status with rider.';
  }
  return 'Review full transcript & collected metadata before sending resolution reply.';
}

/**
 * Steps through Swiggy/Zomato guided flows and returns either:
 * - { reply, flowState } for instant guidance / further detail probing, OR
 * - { escalate: true, ticketPayload } when enough structured context is gathered.
 */
export function processFlowAction(actionId, currentFlowState, context, extraInput = {}) {
  const { activeOrder, latestOrder, parentProfile, activeDriver } = context;
  const order = activeOrder || latestOrder;
  const walletBal = parentProfile?.walletBalance || 0;
  const dailyRate = parentProfile?.dailyRate || 50;

  switch (actionId) {
    // ── PARENT: DELAY / WHERE IS MY TIFFIN ──────────────────────
    case 'par_delay': {
      if (!order) {
        return {
          reply: {
            sender: 'ai',
            text: 'No live tiffin order has been dispatched yet today. Tap **"Pack Tiffin & Mark Food Ready"** in your Dashboard to ping a verified rider, or use **Emergency Lunch Request** for 18-min solo dispatch.',
            options: [
              { id: 'par_dispatch', label: '✅ Got it, show dispatch steps' },
              { id: 'human_handoff_delay', label: '👤 Still having trouble placing an order' },
            ],
          },
          flowState: { activeFlow: 'par_delay', step: 'no_order', details: {} },
        };
      }

      const riderInfo = order.driverName ? `Assigned Rider: **${order.driverName}**` : 'Finding nearest verified rider in your corridor';
      return {
        reply: {
          sender: 'ai',
          text: `Live Telemetry for **${order.id}**: Status is **${order.status}**. ${riderInfo}. Target Bell: **${order.lunchTime || parentProfile?.lunchTime || '12:30 PM'}**.\n\nTo help quickly, how delayed is it?`,
          options: [
            { id: 'delay_sub_lt10', label: '⏳ Running < 10 mins behind' },
            { id: 'delay_sub_stuck', label: '📍 Rider GPS stuck / Not moving' },
            { id: 'delay_sub_missed', label: '🚨 School lunch bell is about to be missed!' },
            { id: 'back_menu', label: '← Back to all topics' },
          ],
        },
        flowState: { activeFlow: 'par_delay', step: 'probe_delay', orderId: order.id, details: { category: 'Delivery Delay', orderStatus: order.status } },
      };
    }

    case 'delay_sub_lt10':
      return {
        reply: {
          sender: 'ai',
          text: `Our scooter partners use live corridor shortcuts and usually make up 5–8 minutes before gate closing. We also protect every delivery with our **Zero-Hunger Canteen Guarantee (₹100 voucher)** if a confirmed bell is missed.\n\nWould you like me to notify Support anyway or wait a few minutes?`,
          options: [
            { id: 'escalate_delay_mild', label: '🚨 Escalate to Admin Support anyway' },
            { id: 'resolved_thanks', label: '👍 Wait 5 mins, thanks!' },
          ],
        },
        flowState: { ...currentFlowState, step: 'wait_or_escalate', details: { ...currentFlowState?.details, subIssue: 'Running < 10 mins late' } },
      };

    case 'delay_sub_stuck':
    case 'delay_sub_missed':
    case 'escalate_delay_mild': {
      const subIssue = actionId === 'delay_sub_missed'
        ? 'School lunch bell at risk / missed'
        : actionId === 'delay_sub_stuck'
          ? 'Rider GPS immobile / unreachable'
          : 'Delay check escalation (<10 mins)';
      return {
        reply: {
          sender: 'ai',
          text: `Got it (**${subIssue}**). Please type any brief note (e.g., gate phone unreachable, landmark) or click **"Send Priority Alert Now"** to escalate immediately with full order telemetry.`,
          expectInput: 'delay_note',
          options: [
            { id: 'confirm_escalate_delay', label: '🚨 Send Priority Alert to Admin Now' },
          ],
        },
        flowState: {
          ...currentFlowState,
          activeFlow: 'par_delay',
          step: 'await_delay_note',
          expectInput: 'delay_note',
          details: { category: 'Delivery Delay', subIssue, orderId: order?.id || 'None' },
        },
      };
    }

    // ── PARENT: FOOD QUALITY / SPILLAGE (SWIGGY EVIDENCE FLOW) ─
    case 'par_quality':
      return {
        reply: {
          sender: 'ai',
          text: `I'm sorry to hear there might be an issue with your child's meal! What exact issue occurred${order ? ` for **${order.id}**` : ''}?`,
          options: [
            { id: 'qual_spilled', label: '🍱 Tiffin spilled / Box leaked' },
            { id: 'qual_cold', label: '❄️ Delivered very cold' },
            { id: 'qual_wrong', label: '📦 Wrong student\'s tiffin / Swapped box' },
            { id: 'qual_seal', label: '🔓 Tamper-proof bag seal broken' },
          ],
        },
        flowState: { activeFlow: 'par_quality', step: 'probe_quality', orderId: order?.id || null, details: { category: 'Food Quality / Spillage' } },
      };

    case 'qual_spilled':
    case 'qual_cold':
    case 'qual_wrong':
    case 'qual_seal': {
      const labelMap = {
        qual_spilled: 'Tiffin Spilled / Box Leaked',
        qual_cold: 'Food Delivered Cold',
        qual_wrong: 'Wrong Tiffin / Swapped Student Box',
        qual_seal: 'Tamper-Proof Bag Seal Broken',
      };
      const subIssue = labelMap[actionId];
      return {
        reply: {
          sender: 'ai',
          text: `Recorded: **${subIssue}**.\n\nJust like Swiggy/Zomato quality verification, please **attach a quick photo** of the tiffin/seal (helps fast approval under our Tiffin & Zero-Hunger Cover) or type what happened below before connecting to Admin:`,
          requiresPhotoUpload: true,
          expectInput: 'quality_note',
          options: [
            { id: 'confirm_escalate_quality', label: '📤 Skip Photo & Connect Admin Now' },
          ],
        },
        flowState: {
          ...currentFlowState,
          activeFlow: 'par_quality',
          step: 'collect_evidence',
          requiresPhotoUpload: true,
          expectInput: 'quality_note',
          details: { category: 'Tiffin Quality & Safety', subIssue, orderId: order?.id || 'Not Linked' },
        },
      };
    }

    // ── PARENT: OTP / GATE HANDOVER ─────────────────────────────
    case 'par_otp': {
      const otpDetails = order
        ? `Your live security codes for **${order.id}** are:\n• **Pickup OTP:** \`${order.pickupOtp}\` (share with rider at home)\n• **Delivery OTP:** \`${order.deliveryOtp}\` (for school gate reception)`
        : 'No active order exists right now. Fresh 4-digit Pickup & Delivery OTPs are generated as soon as you dispatch lunch.';
      return {
        reply: {
          sender: 'ai',
          text: `${otpDetails}\n\nWhich OTP or gate handover issue are you facing?`,
          options: [
            { id: 'otp_gate_refused', label: '🏫 School gate security won\'t accept box' },
            { id: 'otp_mismatch', label: '🔑 Rider says OTP is invalid / not working' },
            { id: 'resolved_thanks', label: '✅ Found the OTP, thanks!' },
          ],
        },
        flowState: { activeFlow: 'par_otp', step: 'probe_otp', details: { category: 'OTP & Gate Handover', orderId: order?.id || 'None' } },
      };
    }

    case 'otp_gate_refused':
    case 'otp_mismatch': {
      const subIssue = actionId === 'otp_gate_refused'
        ? 'School gate security handover issue'
        : 'Driver/Parent OTP verification failure';
      return {
        reply: {
          sender: 'ai',
          text: `Got it (**${subIssue}**). Type the gate number, staff name, or any detail — or escalate immediately so Admin can coordinate with the rider & gate.`,
          expectInput: 'otp_note',
          options: [
            { id: 'confirm_escalate_otp', label: '🚨 Escalate Gate/OTP Issue Now' },
          ],
        },
        flowState: {
          activeFlow: 'par_otp',
          step: 'await_otp_note',
          expectInput: 'otp_note',
          details: { category: 'OTP & Gate Handover', subIssue, orderId: order?.id || 'None' },
        },
      };
    }

    // ── PARENT: WALLET, PASS & UTR REFUND FLOW ─────────────────
    case 'par_payment':
      return {
        reply: {
          sender: 'ai',
          text: `Here is your live billing snapshot:\n• **Wallet Rollover Balance:** ₹${walletBal}\n• **Active Subscription:** ${parentProfile?.subscriptionPlan || 'None active'}\n• **Remaining Days:** ${parentProfile?.passRemainingDays || 0} days\n\nWhat billing or refund help do you need?`,
          options: [
            { id: 'pay_utr_stuck', label: '💳 Paid via UPI / Money debited (Enter UTR)' },
            { id: 'pay_holiday_explain', label: '🗓️ How Holiday Auto-Pause credits ₹ wallet' },
            { id: 'pay_refund_req', label: '💸 Request cancellation / pass refund' },
            { id: 'back_menu', label: '← Back to all topics' },
          ],
        },
        flowState: { activeFlow: 'par_payment', step: 'probe_payment', details: { category: 'Payments, Wallet & Refunds', walletBalance: walletBal } },
      };

    case 'pay_holiday_explain':
      return {
        reply: {
          sender: 'ai',
          text: `Under LunchMate's **Zero-Deduction Rollover**, pausing deliveries for a school holiday or sick day via the **Holiday Auto-Pause** toggle credits **100% of your daily rate (₹${dailyRate}/day)** back to your LunchMate Wallet immediately — and auto-deducts on your next renewal!\n\nDid a pause credit miss updating?`,
          options: [
            { id: 'confirm_escalate_wallet', label: '👤 Credit missing — Escalate to Admin' },
            { id: 'resolved_thanks', label: '✅ Makes sense, thanks!' },
          ],
        },
        flowState: { ...currentFlowState, details: { category: 'Wallet & Holiday Pause', subIssue: 'Holiday Auto-Pause wallet inquiry' } },
      };

    case 'pay_utr_stuck':
      return {
        reply: {
          sender: 'ai',
          text: `Let's verify your UPI transaction! Please type your **12-digit UPI UTR / Reference Number** below (e.g. \`412890112233\`) along with the paid amount — I will package it directly for Admin Escrow reconciliation.`,
          expectInput: 'utr',
          options: [
            { id: 'confirm_escalate_payment', label: '⚠️ I don\'t have the UTR handy — Escalate' },
          ],
        },
        flowState: {
          activeFlow: 'par_payment',
          step: 'await_utr',
          expectInput: 'utr',
          details: { category: 'Payment / UTR Reconciliation', subIssue: 'UPI amount debited — Pass/Order unconfirmed' },
        },
      };

    case 'pay_refund_req':
      return {
        reply: {
          sender: 'ai',
          text: `Before routing your refund request to Billing Admin, what is the primary reason for requesting a refund?`,
          options: [
            { id: 'refund_relocate', label: '🚚 Relocating / Changing city' },
            { id: 'refund_duplicate', label: '💳 Charged twice / Duplicate payment' },
            { id: 'refund_service', label: '⏱️ Service / Delivery issue' },
          ],
        },
        flowState: { activeFlow: 'par_payment', step: 'probe_refund_reason', details: { category: 'Refund Request' } },
      };

    case 'refund_relocate':
    case 'refund_duplicate':
    case 'refund_service': {
      const reasons = {
        refund_relocate: 'Relocating / Leaving coverage zone',
        refund_duplicate: 'Duplicate charge / Double UPI deduction',
        refund_service: 'Service delay / Missed bell refund request',
      };
      return {
        escalate: true,
        ticketPayload: buildTicketPayload(context, {
          category: 'Billing & Refund',
          subIssue: reasons[actionId],
          note: `Wallet Balance: ₹${walletBal}, Remaining Days: ${parentProfile?.passRemainingDays || 0}`,
        }),
      };
    }

    // ── PARENT: ADDRESS / DISPATCH / EMERGENCY SELF-SERVICE ────
    case 'par_address':
      return {
        reply: {
          sender: 'ai',
          text: `You can update your home doorstep GPS or transfer your child's school directly in **Parent Details & Pickup Hub** → **"Edit / Change Home & School"**. Any unused distance surcharge due to a shorter route automatically credits back to your Wallet!`,
          options: [
            { id: 'confirm_escalate_address', label: '👤 Need Admin help approving unlisted school' },
            { id: 'resolved_thanks', label: '✅ Got it, thanks!' },
          ],
        },
        flowState: { activeFlow: 'par_address', step: 'self_service', details: { category: 'Address & School Registry', subIssue: 'Unlisted school / route assistance' } },
      };

    case 'par_dispatch':
      return {
        reply: {
          sender: 'ai',
          text: `To dispatch today's hot lunchbox:\n1. Open **Subscription Plans** & activate a 5-day, 20-day, or 60-day pass (or use **Emergency Lunch Request** for 1-day ₹65 solo dispatch).\n2. Once morning tiffin is packed warm, click **"Pack Tiffin & Mark Food Ready"** — our nearest rider receives pickup GPS & OTP instantly!`,
          options: [
            { id: 'back_menu', label: '← Back to menu' },
            { id: 'resolved_thanks', label: '✅ Clear, thanks!' },
          ],
        },
        flowState: { activeFlow: 'par_dispatch', step: 'done' },
      };

    case 'par_emergency':
      return {
        reply: {
          sender: 'ai',
          text: `**Emergency Solo Dispatch** assigns a dedicated 1:1 standby rider with zero batching:\n• Base fare (0–3 km): **₹65** (+₹10/extra km)\n• 85% goes directly to the rider, 15% platform escrow\n• Go to the **Emergency Lunch Request** tab to pinpoint pickup location & dispatch!`,
          options: [{ id: 'back_menu', label: '← Back to menu' }],
        },
        flowState: { activeFlow: 'par_emergency', step: 'done' },
      };

    // ── DRIVER PARTNER FLOWS ───────────────────────────────────
    case 'drv_route':
      return {
        reply: {
          sender: 'ai',
          text: `For **${order ? order.id : 'your route'}**, tap **"Navigate to School Gate (Google Maps)"** on the Active Assigned card for turn-by-turn directions.\n\nWhat exact location issue are you seeing?`,
          options: [
            { id: 'drv_gate_closed', label: '🚧 School gate locked / Alternate gate needed' },
            { id: 'drv_wrong_pin', label: '📍 Parent pickup pin doesn\'t match house' },
            { id: 'resolved_thanks', label: '✅ Located cleanly!' },
          ],
        },
        flowState: { activeFlow: 'drv_route', step: 'probe_drv_route', details: { category: 'Driver Route & Gate Issue', orderId: order?.id || 'None' } },
      };

    case 'drv_otp':
      return {
        reply: {
          sender: 'ai',
          text: `If the parent isn't answering at the doorstep or the 4-digit OTP fails:\n1. Tap **"Call Parent"** on your card.\n2. Wait 3 minutes near gate security.\n\nStill unable to complete handover?`,
          options: [
            { id: 'drv_no_show', label: '📵 Parent unreachable after 3 mins' },
            { id: 'drv_otp_error', label: '🔑 OTP rejected / Security desk check' },
          ],
        },
        flowState: { activeFlow: 'drv_otp', step: 'probe_drv_otp', details: { category: 'Driver OTP / Parent Unreachable', orderId: order?.id || 'None' } },
      };

    case 'drv_payout':
      return {
        reply: {
          sender: 'ai',
          text: `Drivers earn **85% flat** of every delivery fare! Emergency rides settle automatically after Delivery OTP verification; monthly contracts settle per cycle.\n\nIf a completed trip payout looks short or delayed, enter the **Order ID** below or escalate directly.`,
          expectInput: 'drv_payout_note',
          options: [
            { id: 'confirm_escalate_drv_payout', label: '💰 Escalate Payout Inquiry to Admin' },
            { id: 'resolved_thanks', label: '👍 Payout explained clearly' },
          ],
        },
        flowState: { activeFlow: 'drv_payout', step: 'await_drv_payout', expectInput: 'drv_payout_note', details: { category: 'Driver Payout & Escrow', subIssue: '85% Payout settlement check' } },
      };

    case 'drv_kyc':
      return {
        reply: {
          sender: 'ai',
          text: `Your current verification status is **${activeDriver?.status || 'Pending'}**. Only Verified partners can toggle **ONLINE & READY**.\n\nNeed Admin to expedite your KYC document review (Aadhaar / DL / PAN)?`,
          options: [
            { id: 'confirm_escalate_drv_kyc', label: '📄 Request Priority KYC Approval Review' },
            { id: 'resolved_thanks', label: '✅ Okay, thanks!' },
          ],
        },
        flowState: { activeFlow: 'drv_kyc', step: 'probe_kyc', details: { category: 'Driver KYC Verification', subIssue: `Partner KYC review (${activeDriver?.status || 'Pending'})` } },
      };

    case 'drv_breakdown':
      return {
        reply: {
          sender: 'ai',
          text: `⚠️ **Emergency Breakdown:** Student tiffin delivery is time-critical before lunch bell. Tap below immediately so Admin Ops can dispatch a standby rider to take over **${order?.id || 'your route'}**!`,
          expectInput: 'breakdown_note',
          options: [
            { id: 'confirm_escalate_breakdown', label: '🚨 Trigger Emergency Order Reassignment' },
          ],
        },
        flowState: {
          activeFlow: 'drv_breakdown',
          step: 'await_breakdown_loc',
          expectInput: 'breakdown_note',
          details: { category: 'Urgent Vehicle Breakdown', subIssue: 'Need immediate standby rider handoff', orderId: order?.id || 'None' },
        },
      };

    case 'drv_gate_closed':
    case 'drv_wrong_pin':
    case 'drv_no_show':
    case 'drv_otp_error': {
      const map = {
        drv_gate_closed: 'School gate closed / alternate gate needed',
        drv_wrong_pin: 'Parent doorstep pin mismatch',
        drv_no_show: 'Parent unreachable at pickup doorstep',
        drv_otp_error: 'OTP handover verification blocked',
      };
      return {
        escalate: true,
        ticketPayload: buildTicketPayload(context, {
          category: 'Driver Operations',
          subIssue: map[actionId],
          note: extraInput?.note || `Order: ${order?.id || 'None'}, Area: ${activeDriver?.area || ''}`,
        }),
      };
    }

    // ── GUEST HELP FLOWS ──────────────────────────────────────
    case 'guest_how':
      return {
        reply: {
          sender: 'ai',
          text: `**How LunchMate Works:**\n1. Parents cook fresh lunch at home and tap **Food Ready**.\n2. Verified local riders pick up with a **Pickup OTP**.\n3. Live 3-sec GPS tracks to the school gate.\n4. Delivered before 12:30 PM with a **Delivery OTP** at school reception.`,
          options: [{ id: 'back_menu', label: '← Explore more' }, { id: 'human_handoff', label: '👤 Talk to Support Team' }],
        },
        flowState: { activeFlow: 'guest', step: 'done' },
      };

    case 'guest_pricing':
      return {
        reply: {
          sender: 'ai',
          text: `Passes start at **₹35/day** (Quarterly) and **₹42/day** (20-Day Standard) for 0–3 km corridors, with Emergency Solo Dispatch at **₹65**. Drivers keep **85%** with zero hidden restaurant markup.`,
          options: [{ id: 'back_menu', label: '← Explore more' }],
        },
        flowState: { activeFlow: 'guest', step: 'done' },
      };

    case 'guest_safety':
      return {
        reply: {
          sender: 'ai',
          text: `Every ride uses tamper-evident handover, Aadhaar/DL/PAN verified riders, **Dual OTP security**, and a **Zero-Hunger Canteen Guarantee** if a delivery misses school bell.`,
          options: [{ id: 'back_menu', label: '← Explore more' }],
        },
        flowState: { activeFlow: 'guest', step: 'done' },
      };

    // ── DIRECT ESCALATION CONFIRMATIONS & NAVIGATION ──────────
    case 'confirm_escalate_delay':
    case 'confirm_escalate_quality':
    case 'confirm_escalate_otp':
    case 'confirm_escalate_wallet':
    case 'confirm_escalate_payment':
    case 'confirm_escalate_address':
    case 'confirm_escalate_drv_payout':
    case 'confirm_escalate_drv_kyc':
    case 'confirm_escalate_breakdown':
    case 'human_handoff':
    case 'human_handoff_delay':
      return {
        escalate: true,
        ticketPayload: buildTicketPayload(context, {
          activeFlow: currentFlowState?.activeFlow || actionId,
          category: currentFlowState?.details?.category || 'General Support Request',
          subIssue: currentFlowState?.details?.subIssue || 'User requested Live Support Specialist',
          note: extraInput?.note || currentFlowState?.details?.note || '',
          utrRef: extraInput?.utrRef || currentFlowState?.details?.utrRef || '',
          evidencePhoto: extraInput?.evidencePhoto || currentFlowState?.details?.evidencePhoto || null,
        }),
      };

    case 'resolved_thanks':
      return {
        reply: {
          sender: 'ai',
          text: 'Glad that helped! Remember you can tap **AI Help** anytime during school days. Have a wonderful day! 🍱',
          options: [{ id: 'back_menu', label: '🔄 Ask Another Question' }],
        },
        flowState: { activeFlow: null, step: 'idle', details: {} },
      };

    case 'back_menu':
      return {
        reply: getInitialSupportGreeting(context),
        flowState: { activeFlow: null, step: 'idle', details: {} },
      };

    default:
      return null;
  }
}

export function buildTicketPayload(context, details = {}) {
  const { activeRole, userName, userPhone, parentProfile, activeOrder, latestOrder, activeDriver } = context;
  const order = activeOrder || latestOrder;
  const category = details.category || 'Support Inquiry';
  const subIssue = details.subIssue || 'Assistance needed';
  const priority = detectPriority({
    flow: details.activeFlow || details.category,
    subIssue,
    text: `${details.note || ''} ${details.utrRef || ''}`,
  });
  const policyHint = getPolicyHint({
    category,
    subIssue,
    hasPhotoEvidence: Boolean(details.evidencePhoto),
    utrRef: details.utrRef,
  });

  return {
    userName: userName || (activeRole === 'driver' ? 'Driver Partner' : 'Parent'),
    userRole: activeRole === 'driver' ? 'Driver' : activeRole === 'parent' ? 'Parent' : 'Guest',
    userPhone: userPhone || 'Not Provided',
    orderId: order?.id || null,
    schoolName: order?.schoolName || parentProfile?.schoolName || null,
    studentName: order?.studentName || parentProfile?.studentName || null,
    driverVehicle: activeRole === 'driver' ? activeDriver?.vehicle : order?.driverName || null,
    category,
    subIssue,
    priority,
    policyHint,
    utrRef: details.utrRef || '',
    estimatedWait: priority === 'CRITICAL' ? '< 1 min' : '~2 mins',
    collectedDetails: {
      note: details.note || '',
      utrRef: details.utrRef || '',
      hasPhotoEvidence: Boolean(details.evidencePhoto),
      walletBalance: parentProfile?.walletBalance ?? 0,
      passRemainingDays: parentProfile?.passRemainingDays ?? 0,
      subscriptionPlan: parentProfile?.subscriptionPlan || 'None',
    },
    evidencePhoto: details.evidencePhoto || null,
    reason: `${category} — ${subIssue}${order?.id ? ` (${order.id})` : ''}${details.utrRef ? ` [UTR: ${details.utrRef}]` : ''}`,
  };
}
