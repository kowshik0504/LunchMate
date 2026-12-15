import { getStoredAuthToken } from './apiClient';
import { postSupportAiChat } from './authService';
import { getOrderStatusLabel } from '../utils/deliveryConstants';

/**
 * LunchMate AI Support Service
 * Routes authenticated requests through our backend `/api/support/ai` proxy
 * (no LLM keys ever leave the server) and falls back cleanly to policy-aware
 * deterministic support responses when offline or unauthenticated.
 */

export function buildLocalIntelligentReply(messages = [], context = {}) {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const lower = last.toLowerCase();
  const order = context?.activeOrder || context?.latestOrder;
  const parent = context?.parentProfile || {};

  if (lower.includes('utr') || /\b\d{10,16}\b/.test(last.replace(/\s+/g, ''))) {
    return `Thank you! I've noted those transaction details. Tap **"Send to Finance Admin"** below so our reconciliation desk verifies your UPI UTR and updates your pass/wallet balance right away.`;
  }
  if (lower.includes('late') || lower.includes('delay') || lower.includes('where')) {
    if (order) {
      return `Order **${order.id}** (${order.schoolName || 'School'}) is currently **${getOrderStatusLabel(order.status)}**${order.driverName ? ` with rider **${order.driverName}**` : ''}. If the delivery is overdue past **${order.lunchTime || '12:30 PM'}**, click **Talk to Support Specialist** below for an instant Zero-Hunger priority check.`;
    }
    return `You don't have an active delivery right now. Tap **"Pack Tiffin & Mark Food Ready"** on your dashboard once lunch is packed, or use **Emergency Lunch Request** for 1-to-1 dispatch.`;
  }
  if (lower.includes('otp')) {
    if (order?.pickupOtp) {
      return `For **${order.id}**: Pickup OTP is **${order.pickupOtp}** (for your doorstep pickup) and School Gate OTP is **${order.gateOtp || order.deliveryOtp}** (verified at school gate reception).`;
    }
    return `Fresh 4-digit Pickup & School Gate OTPs are generated automatically once food is marked ready.`;
  }
  if (lower.includes('wallet') || lower.includes('holiday') || lower.includes('pause') || lower.includes('pass') || lower.includes('leave')) {
    return `Your Wallet Balance is **₹${parent.walletBalance || 0}**${parent.subscriptionPlan ? ` on **${parent.subscriptionPlan}** (${parent.passRemainingDays || 0} days left)` : ''}. Leaves requested before **9:00 PM** the previous day automatically credit 100% of that day's pass rate to your wallet.`;
  }
  if (lower.includes('spill') || lower.includes('cold') || lower.includes('wrong') || lower.includes('broken')) {
    return `I'm really sorry about that! All LunchMate deliveries carry Tiffin & Zero-Hunger protection. Please select **Spillage, cold tiffin or seal issue** or connect directly with our Admin Specialist so we can review and assist immediately.`;
  }

  return `I've checked your LunchMate account${order ? ` (Order **${order.id}**, Status: **${getOrderStatusLabel(order.status)}**)` : ''}. Pick a guided category above or click **Talk to Support Specialist** below if you want our team to inspect this directly.`;
}

export const chatWithGroqAI = async (messages, context = {}) => {
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  if (!lastUserMessage.trim()) {
    return buildLocalIntelligentReply(messages, context);
  }

  const token = getStoredAuthToken();
  if (!token) {
    return buildLocalIntelligentReply(messages, context);
  }

  try {
    const compactContext = {
      activeRole: context?.activeRole || 'parent',
      walletBalance: context?.parentProfile?.walletBalance || 0,
      subscriptionPlan: context?.parentProfile?.subscriptionPlan || null,
      passRemainingDays: context?.parentProfile?.passRemainingDays || 0,
      activeOrder: context?.activeOrder
        ? {
            id: context.activeOrder.id,
            status: context.activeOrder.status,
            schoolName: context.activeOrder.schoolName,
            driverName: context.activeOrder.driverName,
            lunchTime: context.activeOrder.lunchTime,
          }
        : null,
    };

    const data = await postSupportAiChat({
      message: lastUserMessage,
      history: messages.slice(-8),
      context: compactContext,
    });

    if (data?.reply) {
      return data.reply;
    }
  } catch (err) {
    console.warn('Support AI backend fallback engaged:', err?.message || err);
  }

  return buildLocalIntelligentReply(messages, context);
};
