/**
 * LunchMate AI Support Service
 * Uses Groq LLM when VITE_GROQ_API_KEY / localStorage groq_api_key is configured,
 * and falls back cleanly to LunchMate policy-aware assistance when offline/unconfigured.
 */

function buildLocalIntelligentReply(messages = [], context = {}) {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const lower = last.toLowerCase();
  const order = context?.activeOrder || context?.latestOrder;
  const parent = context?.parentProfile || {};

  if (lower.includes('utr') || /\b\d{10,16}\b/.test(last.replace(/\s+/g, ''))) {
    return `Thank you! I've noted those transaction details. Tap **"Send to Finance Admin"** below so our reconciliation desk verifies your UPI UTR and updates your pass/wallet balance right away.`;
  }
  if (lower.includes('late') || lower.includes('delay') || lower.includes('where')) {
    if (order) {
      return `Order **${order.id}** (${order.schoolName || 'School'}) is currently **${order.status}**${order.driverName ? ` with rider **${order.driverName}**` : ''}. If the delivery is overdue past **${order.lunchTime || '12:30 PM'}**, click **Talk to Support Specialist** below for an instant Zero-Hunger priority check.`;
    }
    return `You don't have an active delivery right now. Tap **"Pack Tiffin & Mark Food Ready"** on your dashboard once lunch is packed, or use **Emergency Lunch Request** for 1-to-1 dispatch.`;
  }
  if (lower.includes('otp')) {
    if (order?.pickupOtp) {
      return `For **${order.id}**: Pickup OTP is **${order.pickupOtp}** (for your doorstep pickup) and Delivery OTP is **${order.deliveryOtp}** (verified at school gate reception).`;
    }
    return `Fresh 4-digit Pickup & Delivery OTPs are generated automatically as soon as your tiffin order is dispatched.`;
  }
  if (lower.includes('wallet') || lower.includes('holiday') || lower.includes('pause') || lower.includes('pass')) {
    return `Your Wallet Balance is **₹${parent.walletBalance || 0}**${parent.subscriptionPlan ? ` on **${parent.subscriptionPlan}** (${parent.passRemainingDays || 0} days left)` : ''}. Pausing for holidays via **Holiday Auto-Pause** credits 100% of that day's pass rate to your wallet automatically.`;
  }
  if (lower.includes('spill') || lower.includes('cold') || lower.includes('wrong') || lower.includes('broken')) {
    return `I'm really sorry about that! All LunchMate deliveries carry Tiffin & Zero-Hunger protection. Please select **Spillage, cold tiffin or seal issue** or connect directly with our Admin Specialist so we can review and assist immediately.`;
  }

  return `I've checked your LunchMate account${order ? ` (Order **${order.id}**, Status: **${order.status}**)` : ''}. You can pick a guided category above or click **Talk to Support Specialist** below if you want our team to inspect this directly.`;
}

export const chatWithGroqAI = async (messages, context = {}) => {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY || (typeof localStorage !== 'undefined' ? localStorage.getItem('groq_api_key') : '');

  if (!apiKey || apiKey === 'paste_your_api_key_here') {
    return buildLocalIntelligentReply(messages, context);
  }

  const orderSummary = context?.activeOrder
    ? `ActiveOrder=${context.activeOrder.id}, Status=${context.activeOrder.status}, School=${context.activeOrder.schoolName}, Driver=${context.activeOrder.driverName || 'Searching'}, Bell=${context.activeOrder.lunchTime}`
    : 'No active order currently';

  const systemPrompt = [
    'You are LunchMate AI Support Care (matching Swiggy/Zomato conversational support standards) for a home-to-school tiffin delivery network.',
    'Style: warm, concise (max 3 short sentences), empathetic, action-oriented. Ask 1 clear clarifying question when details are missing (e.g. Order ID, UTR, spillage/delay duration) before escalating.',
    `Context: Role=${context?.activeRole || 'guest'}, Wallet=Rs.${context?.parentProfile?.walletBalance || 0}, Pass=${context?.parentProfile?.subscriptionPlan || 'None'}, ${orderSummary}.`,
    'Key policies: Drivers retain 85%, platform escrow 15%. Dual 4-digit OTP (Pickup & Delivery). Holiday Auto-Pause credits 100% daily rate to wallet. Zero-Hunger Guarantee covers verified missed school bells.',
  ].join(' ');

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: "groq/compound-mini",
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages
        ],
        temperature: 0.5,
        max_tokens: 180
      })
    });

    if (!response.ok) {
      return buildLocalIntelligentReply(messages, context);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content || buildLocalIntelligentReply(messages, context);
  } catch (error) {
    console.warn("AI fallback engaged:", error?.message || error);
    return buildLocalIntelligentReply(messages, context);
  }
};
