import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Send,
  Bot,
  Sparkles,
  Phone,
  RotateCcw,
  Camera,
  Package,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  User,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { chatWithGroqAI } from '../services/groqService';
import { TypingDotsLoader } from './ui/Loaders';
import {
  QUICK_INTENT_KEYWORDS,
  URGENCY_KEYWORDS,
  buildSupportContext,
  getInitialSupportGreeting,
  processFlowAction,
  buildTicketPayload,
} from '../utils/supportEngine';

const getNowTime = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const EXPECT_INPUT_META = {
  utr: {
    title: 'UPI Reference Needed',
    hint: 'Enter your 12-digit UPI UTR / Transaction ID (e.g., 412345678901).',
    placeholder: 'Type 12-digit UPI UTR number...',
  },
  delay_note: {
    title: 'Optional Delivery Note',
    hint: 'Add school gate details or how urgent lunch recess is, then press Send.',
    placeholder: 'e.g., Lunch bell is at 12:15 PM, please alert rider...',
  },
  quality_note: {
    title: 'Describe Quality / Spillage Issue',
    hint: 'Tell us what happened (spilled curry, loose lid, cold meal) & optionally attach a photo.',
    placeholder: 'Describe issue or attach photo & send...',
  },
  otp_note: {
    title: 'Security Gate / OTP Detail',
    hint: 'Share the gate name, guard instruction, or OTP issue for the dispatch team.',
    placeholder: 'e.g., Watchman at Gate 2 needs parent phone...',
  },
  drv_payout_note: {
    title: 'Payout Query Details',
    hint: 'Mention trip date or school stop count so Accounts can audit.',
    placeholder: 'e.g., Completed 4 stops at DAV on Tuesday...',
  },
  breakdown_note: {
    title: 'Emergency Breakdown Info',
    hint: 'Share exact landmark/road & remaining lunchbox count for immediate rescue van.',
    placeholder: 'e.g., Near Guindy Signal, 6 boxes remaining...',
  },
};

const EXPECT_TO_CONFIRM_ACTION = {
  delay_note: 'confirm_escalate_delay',
  quality_note: 'confirm_escalate_quality',
  otp_note: 'confirm_escalate_otp',
  utr: 'confirm_escalate_wallet',
  drv_payout_note: 'confirm_escalate_drv_payout',
  breakdown_note: 'confirm_escalate_breakdown',
};

const PRIORITY_STYLES = {
  CRITICAL: { bg: 'rgba(220, 38, 38, 0.14)', color: '#DC2626', border: 'rgba(220, 38, 38, 0.35)' },
  HIGH: { bg: 'rgba(234, 88, 12, 0.14)', color: '#EA580C', border: 'rgba(234, 88, 12, 0.35)' },
  NORMAL: { bg: 'rgba(13, 148, 136, 0.14)', color: '#0D9488', border: 'rgba(13, 148, 136, 0.3)' },
};

/**
 * Safely renders lightweight bold markdown (**text**) and line breaks inside chat bubbles.
 */
const renderFormattedText = (text) => {
  if (!text) return null;
  const lines = String(text).split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={pIdx} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
};

export const AIChatDrawer = ({ isOpen, onClose }) => {
  const {
    activeRole,
    parentProfile,
    orders,
    drivers,
    activeDriverId,
    escalatedChats,
    escalateChatToAdmin,
    appendEscalatedMessage,
  } = useAppState();

  const supportContext = useMemo(
    () =>
      buildSupportContext({
        activeRole,
        parentProfile,
        orders,
        drivers,
        activeDriverId,
      }),
    [activeRole, parentProfile, orders, drivers, activeDriverId]
  );

  const [messages, setMessages] = useState([]);
  const [flowState, setFlowState] = useState({
    step: 'menu',
    flow: null,
    subIssue: null,
    expectInput: null,
    requiresPhotoUpload: false,
  });
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState(null);
  const [attachedPhoto, setAttachedPhoto] = useState(null);
  const [capturedNotes, setCapturedNotes] = useState({});

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const syncedAdminCountRef = useRef(0);

  const liveTicket = useMemo(
    () => (activeTicketId ? escalatedChats.find((t) => t.id === activeTicketId) || null : null),
    [activeTicketId, escalatedChats]
  );

  const buildInitialMessages = () => {
    const greeting = getInitialSupportGreeting(supportContext);
    return [
      {
        ...greeting,
        timestamp: getNowTime(),
      },
    ];
  };

  const resetConversation = () => {
    setActiveTicketId(null);
    setAttachedPhoto(null);
    setCapturedNotes({});
    syncedAdminCountRef.current = 0;
    setFlowState({
      step: 'menu',
      flow: null,
      subIssue: null,
      expectInput: null,
      requiresPhotoUpload: false,
    });
    setInput('');
    setMessages(buildInitialMessages());
  };

  // Re-initialize chat when role changes
  useEffect(() => {
    resetConversation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRole]);

  // Refresh greeting context when drawer opens on a fresh untouched conversation (e.g. parent just placed an order)
  useEffect(() => {
    if (isOpen && !activeTicketId && messages.length <= 1) {
      setMessages(buildInitialMessages());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, supportContext.latestOrder?.id, supportContext.parentOrders?.length]);

  // Sync Admin replies & resolution status back into the open drawer
  useEffect(() => {
    if (!liveTicket) return;
    const isResolved = String(liveTicket.status || '').toLowerCase() === 'resolved';
    const adminMessages = (liveTicket.messages || []).filter(
      (m) => (m.sender || m.role) === 'admin'
    );
    if (adminMessages.length > syncedAdminCountRef.current) {
      const newlyArrived = adminMessages.slice(syncedAdminCountRef.current);
      syncedAdminCountRef.current = adminMessages.length;
      setMessages((prev) => [
        ...prev,
        ...newlyArrived.map((m) => ({
          sender: 'admin',
          text: m.text || m.content || '',
          timestamp: m.timestamp || getNowTime(),
        })),
        ...(isResolved
          ? [
              {
                sender: 'system',
                text: `Ticket #${liveTicket.id} has been marked Resolved by our Support Specialist. Start a new chat anytime if you need more help.`,
                timestamp: getNowTime(),
                options: [{ id: 'back_menu', label: 'Start New Help Topic' }],
              },
            ]
          : []),
      ]);
    }
  }, [liveTicket]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen, attachedPhoto]);

  if (!isOpen) return null;

  const finalizeEscalation = (rawPayload, transcriptMessages, noteData = {}) => {
    const basePayload =
      rawPayload || buildTicketPayload(supportContext, noteData);
    const mergedPayload = {
      ...basePayload,
      collectedDetails: {
        ...(typeof basePayload.collectedDetails === 'object' && basePayload.collectedDetails !== null
          ? basePayload.collectedDetails
          : {}),
        ...(noteData.note ? { note: noteData.note } : {}),
        ...(noteData.utrRef ? { utrRef: noteData.utrRef } : {}),
        hasPhotoEvidence: Boolean(
          noteData.evidencePhoto || basePayload.evidencePhoto || attachedPhoto?.dataUrl
        ),
      },
      utrRef: noteData.utrRef || basePayload.utrRef || '',
      evidencePhoto: noteData.evidencePhoto || basePayload.evidencePhoto || attachedPhoto?.dataUrl || null,
      messages: transcriptMessages.map((m) => ({
        sender: m.sender,
        text: m.text,
        photo: m.photo || null,
        timestamp: m.timestamp || getNowTime(),
      })),
    };

    const createdTicket = escalateChatToAdmin(mergedPayload);
    setActiveTicketId(createdTicket.id);
    syncedAdminCountRef.current = 0;
    setAttachedPhoto(null);
    setFlowState((prev) => ({
      ...prev,
      step: 'escalated',
      expectInput: null,
      requiresPhotoUpload: false,
    }));

    const summaryLines = [
      `**Escalated to Priority Care Desk (#${createdTicket.id})**`,
      `• **Priority:** ${createdTicket.priority}`,
      createdTicket.orderId ? `• **Linked Order:** #${createdTicket.orderId}` : null,
      createdTicket.utrRef ? `• **UTR Ref:** ${createdTicket.utrRef}` : null,
      createdTicket.policyHint ? `• **Resolution Desk:** ${createdTicket.policyHint}` : null,
      `\nA Support Specialist now has your full summary and will reply right here. You can type any extra details below.`,
    ]
      .filter(Boolean)
      .join('\n');

    setMessages([
      ...transcriptMessages,
      {
        sender: 'system',
        text: summaryLines,
        timestamp: getNowTime(),
      },
    ]);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Please choose an image smaller than 4 MB so it uploads cleanly for the Quality Specialist.',
          timestamp: getNowTime(),
        },
      ]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedPhoto({ name: file.name, dataUrl: reader.result });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runFlowStep = (actionId, baseMessages, extraInput = {}) => {
    const mergedExtra = {
      ...capturedNotes,
      evidencePhoto: attachedPhoto?.dataUrl || null,
      transcript: baseMessages,
      ...extraInput,
    };

    const result = processFlowAction(actionId, flowState, supportContext, mergedExtra);
    if (!result) return false;

    if (result.flowState) {
      setFlowState(result.flowState);
    }

    if (result.escalate) {
      finalizeEscalation(result.ticketPayload, baseMessages, mergedExtra);
      return true;
    }

    if (result.reply) {
      setMessages([
        ...baseMessages,
        {
          ...result.reply,
          timestamp: getNowTime(),
        },
      ]);
      return true;
    }
    return false;
  };

  const handleOptionClick = (opt) => {
    if (isTyping) return;

    if (opt.id === 'back_menu' && String(liveTicket?.status || '').toLowerCase() === 'resolved') {
      resetConversation();
      return;
    }

    const userMsg = {
      sender: 'user',
      text: opt.label,
      photo: attachedPhoto?.dataUrl || null,
      timestamp: getNowTime(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);

    const handled = runFlowStep(opt.id, nextMessages);
    if (handled) return;

    // Fallback to AI if action wasn't handled locally
    handleAIQuery(opt.label, nextMessages);
  };

  const handleAIQuery = async (queryText, currentMessages) => {
    setIsTyping(true);
    const apiMessages = currentMessages.map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    const aiReply = await chatWithGroqAI(apiMessages, supportContext);
    setIsTyping(false);

    setMessages((prev) => [
      ...prev,
      {
        sender: 'ai',
        text: aiReply,
        timestamp: getNowTime(),
        options: [
          { id: 'human_handoff', label: 'Connect to Support Specialist' },
          { id: 'back_menu', label: 'Main Help Topics' },
        ],
      },
    ]);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && !attachedPhoto) || isTyping) return;

    const userText = trimmed || (attachedPhoto ? `Attached photo evidence: ${attachedPhoto.name}` : '');
    const userMsg = {
      sender: 'user',
      text: userText,
      photo: attachedPhoto?.dataUrl || null,
      timestamp: getNowTime(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');

    // 1. Live ticket active & still Open: stream message straight to Admin Inbox
    if (liveTicket && String(liveTicket.status || '').toLowerCase() === 'open') {
      appendEscalatedMessage(liveTicket.id, {
        sender: 'user',
        text: userText,
        photo: attachedPhoto?.dataUrl || null,
        timestamp: userMsg.timestamp,
      });
      setAttachedPhoto(null);
      return;
    }

    // 2. If previous ticket was resolved and user writes again, reset ticket lock cleanly
    if (liveTicket && String(liveTicket.status || '').toLowerCase() === 'resolved') {
      setActiveTicketId(null);
    }

    // 3. Profanity & tone guard -> fast de-escalation to human specialist
    const profanityRegex = /\b(stupid|idiot|scam|useless|shit|damn|fuck|cheat|fraudsters)\b/i;
    if (profanityRegex.test(userText)) {
      setMessages([
        ...nextMessages,
        {
          sender: 'ai',
          text: 'I understand how frustrating a lunch delivery issue is — your child’s meal matters to us. Let me connect you straight to a **Senior Support Specialist** so this gets resolved fast.',
          timestamp: getNowTime(),
          options: [
            { id: 'human_handoff', label: 'Escalate to Senior Specialist Now' },
            { id: 'back_menu', label: 'Choose Specific Order Issue' },
          ],
        },
      ]);
      return;
    }

    // 4. Guided detail collection step (`expectInput` mode, just like Swiggy/Zomato probing)
    if (flowState.expectInput) {
      const mode = flowState.expectInput;

      if (mode === 'utr') {
        const cleanedUtr = userText.replace(/\s+/g, '');
        if (cleanedUtr.length < 6) {
          setMessages([
            ...nextMessages,
            {
              sender: 'ai',
              text: 'That looks too short for a bank reference. Please type the full **12-digit UPI UTR / Transaction ID** from GPay, PhonePe, or Paytm.',
              timestamp: getNowTime(),
            },
          ]);
          return;
        }
        const updatedNotes = { ...capturedNotes, utrRef: cleanedUtr, note: `UPI UTR: ${cleanedUtr}` };
        setCapturedNotes(updatedNotes);
        const lastAiOpts = [...messages].reverse().find((m) => m.options?.length)?.options || [];
        const confirmOpt =
          lastAiOpts.find((o) => o.id.startsWith('confirm_escalate'))?.id ||
          EXPECT_TO_CONFIRM_ACTION[mode];
        runFlowStep(confirmOpt, nextMessages, updatedNotes);
        return;
      }

      const updatedNotes = {
        ...capturedNotes,
        note: userText,
        text: userText,
        evidencePhoto: attachedPhoto?.dataUrl || null,
      };
      setCapturedNotes(updatedNotes);

      const lastAiOpts = [...messages].reverse().find((m) => m.options?.length)?.options || [];
      const confirmOpt =
        lastAiOpts.find((o) => o.id.startsWith('confirm_escalate'))?.id ||
        EXPECT_TO_CONFIRM_ACTION[mode];

      if (confirmOpt) {
        runFlowStep(confirmOpt, nextMessages, updatedNotes);
        return;
      }
    }

    // 5. Urgency / human demand detection
    const lowerText = userText.toLowerCase();
    const wantsHuman =
      URGENCY_KEYWORDS.some((kw) => lowerText.includes(kw)) ||
      /\b(human|agent|representative|executive|manager|escalate|call me|support desk)\b/i.test(userText);

    if (wantsHuman && /\b(human|agent|representative|executive|manager|escalate|talk to)\b/i.test(userText)) {
      runFlowStep('human_handoff', nextMessages, { note: userText });
      return;
    }

    // 6. Intent auto-routing from free-text typing into guided Swiggy/Zomato flows
    const matchedIntent = QUICK_INTENT_KEYWORDS.find((entry) =>
      entry.patterns.some((p) => lowerText.includes(p))
    );
    if (matchedIntent) {
      const routed = runFlowStep(matchedIntent.flow, nextMessages, { note: userText });
      if (routed) return;
    }

    // 7. Conversational Groq AI / Smart Policy Response
    await handleAIQuery(userText, nextMessages);
  };

  const triggerManualEscalation = () => {
    if (liveTicket && String(liveTicket.status || '').toLowerCase() === 'open') return;
    const nextMessages = [
      ...messages,
      { sender: 'user', text: 'Connect me to a Human Support Specialist', timestamp: getNowTime() },
    ];
    runFlowStep('human_handoff', nextMessages, { note: 'User requested direct human specialist handover.' });
  };

  const lastAiMsg = [...messages].reverse().find((m) => m.sender === 'ai' || m.sender === 'system');
  const showPhotoStrip =
    Boolean(flowState.requiresPhotoUpload || lastAiMsg?.requiresPhotoUpload || attachedPhoto) &&
    (!liveTicket || String(liveTicket.status || '').toLowerCase() === 'open');
  const expectMeta = flowState.expectInput ? EXPECT_INPUT_META[flowState.expectInput] : null;
  const activePriorityStyle = liveTicket
    ? PRIORITY_STYLES[String(liveTicket.priority || liveTicket.urgency || 'NORMAL').toUpperCase()] || PRIORITY_STYLES.NORMAL
    : null;

  React.useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LunchMate Care AI Support"
      data-testid="ai-chat-drawer"
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        width: 'min(100vw, 440px)',
        maxWidth: '100vw',
        height: '100dvh',
        background: 'var(--bg-card)',
        borderLeft: '1px solid var(--border-light)',
        zIndex: 20000,
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '-12px 0 40px rgba(0,0,0,0.16)',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: 'calc(16px + env(safe-area-inset-top, 0px)) 18px 14px',
          borderBottom: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          background: 'var(--bg-card-warm)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #D97706, #F59E0B)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(217,119,6,0.28)',
            }}
          >
            <Bot size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong
                style={{
                  color: 'var(--text-heading)',
                  fontSize: '1rem',
                  fontFamily: 'var(--font-display)',
                }}
              >
                LunchMate Care AI
              </strong>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 99,
                  background: 'rgba(13, 148, 136, 0.12)',
                  color: '#0D9488',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {supportContext.activeRole}
              </span>
            </div>

            {liveTicket ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                <span
                  data-testid="ticket-status-pill"
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 99,
                    background:
                      String(liveTicket.status || '').toLowerCase() === 'resolved'
                        ? 'rgba(21,128,61,0.14)'
                        : activePriorityStyle.bg,
                    color: String(liveTicket.status || '').toLowerCase() === 'resolved' ? '#15803D' : activePriorityStyle.color,
                    border: `1px solid ${
                      String(liveTicket.status || '').toLowerCase() === 'resolved'
                        ? 'rgba(21,128,61,0.35)'
                        : activePriorityStyle.border
                    }`,
                  }}
                >
                  #{liveTicket.id} • {String(liveTicket.status || '').toLowerCase() === 'resolved' ? 'Resolved' : `${String(liveTicket.priority || 'NORMAL').toUpperCase()} Queue`}
                </span>
              </div>
            ) : (
              <div
                style={{
                  fontSize: '0.74rem',
                  color: '#15803D',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  fontWeight: 600,
                  marginTop: 2,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22C55E' }} />
                Instant Order-Aware Support • 24×7
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={resetConversation}
            title="Start New Support Chat"
            aria-label="New Support Chat"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '50%',
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--text-muted)',
            }}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Help"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '50%',
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--text-muted)',
            }}
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {/* Chat Messages Viewport */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          background: 'var(--bg-page)',
        }}
      >
        {messages.map((msg, i) => {
          const isUser = msg.sender === 'user';
          const isAdmin = msg.sender === 'admin';
          const isSystem = msg.sender === 'system';

          return (
            <div
              key={i}
              style={{
                alignSelf: isUser ? 'flex-end' : 'flex-start',
                maxWidth: '90%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: isUser ? 'flex-end' : 'flex-start',
              }}
            >
              {/* Role caption for Admin or System */}
              {isAdmin && (
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: '#0D9488',
                    marginBottom: 4,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ShieldCheck size={12} /> Support Specialist (Live)
                </div>
              )}
              {isSystem && (
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: '#D97706',
                    marginBottom: 4,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <AlertTriangle size={12} /> Ticket Dispatch Update
                </div>
              )}

              {/* Embedded Swiggy/Zomato Order Anchor Card */}
              {msg.attachedOrder && (
                <div
                  data-testid="chat-order-card"
                  style={{
                    width: '100%',
                    marginBottom: 8,
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    boxShadow: 'var(--shadow-sm)',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Package size={14} color="#D97706" />
                      Order #{msg.attachedOrder.id}
                    </span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background:
                          msg.attachedOrder.status === 'Delivered'
                            ? 'rgba(21,128,61,0.12)'
                            : 'rgba(217,119,6,0.14)',
                        color: msg.attachedOrder.status === 'Delivered' ? '#15803D' : '#D97706',
                      }}
                    >
                      {msg.attachedOrder.status}
                    </span>
                  </div>
                  <div style={{ color: 'var(--text-body)', fontWeight: 600 }}>
                    {msg.attachedOrder.studentName} • {msg.attachedOrder.schoolName}
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.74rem', marginTop: 3, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span>ETA: {msg.attachedOrder.eta || 'Scheduled'}</span>
                    {(msg.attachedOrder.pickupOtp || msg.attachedOrder.otp) ? (
                      <span>Pickup OTP: <strong>{msg.attachedOrder.pickupOtp || msg.attachedOrder.otp}</strong></span>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Message Bubble */}
              <div
                style={{
                  background: isUser
                    ? 'linear-gradient(135deg, #D97706, #F59E0B)'
                    : isAdmin
                    ? 'rgba(13, 148, 136, 0.14)'
                    : isSystem
                    ? 'rgba(217, 119, 6, 0.08)'
                    : 'var(--bg-card)',
                  color: isUser ? 'white' : 'var(--text-heading)',
                  padding: '12px 15px',
                  borderRadius: isUser
                    ? '18px 18px 4px 18px'
                    : '18px 18px 18px 4px',
                  border: isUser
                    ? 'none'
                    : isAdmin
                    ? '1px solid rgba(13, 148, 136, 0.35)'
                    : isSystem
                    ? '1px solid rgba(217, 119, 6, 0.3)'
                    : '1px solid var(--border-light)',
                  fontSize: '0.88rem',
                  lineHeight: 1.55,
                  boxShadow: isUser ? '0 4px 12px rgba(217,119,6,0.22)' : 'var(--shadow-sm)',
                  wordBreak: 'break-word',
                }}
              >
                {msg.photo && (
                  <img
                    src={msg.photo}
                    alt="Uploaded proof"
                    style={{
                      maxWidth: '100%',
                      maxHeight: 160,
                      borderRadius: 10,
                      marginBottom: 8,
                      display: 'block',
                      objectFit: 'cover',
                    }}
                  />
                )}
                {renderFormattedText(msg.text)}
              </div>

              {msg.timestamp && (
                <div
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-light)',
                    marginTop: 4,
                    padding: '0 4px',
                  }}
                >
                  {msg.timestamp}
                </div>
              )}

              {/* Guided Quick-Reply Decision Chips */}
              {msg.options && msg.options.length > 0 && i === messages.length - 1 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {msg.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleOptionClick(opt)}
                      style={{
                        background: opt.id.startsWith('confirm_escalate') || opt.id.startsWith('human_handoff')
                          ? 'rgba(217, 119, 6, 0.14)'
                          : 'var(--bg-card)',
                        border: opt.id.startsWith('confirm_escalate') || opt.id.startsWith('human_handoff')
                          ? '1px solid rgba(217, 119, 6, 0.45)'
                          : '1px solid var(--border-light)',
                        color: opt.id.startsWith('confirm_escalate') || opt.id.startsWith('human_handoff')
                          ? '#D97706'
                          : 'var(--text-heading)',
                        padding: '8px 13px',
                        borderRadius: 20,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textAlign: 'left',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isTyping && (
          <div
            style={{
              alignSelf: 'flex-start',
              color: 'var(--text-muted)',
              fontSize: '0.82rem',
              fontStyle: 'italic',
              padding: '8px 12px',
              background: 'var(--bg-card)',
              borderRadius: 12,
              border: '1px solid var(--border-light)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              maxWidth: '100%',
            }}
          >
            <Sparkles size={14} color="#D97706" />
            <TypingDotsLoader color="#D97706" />
            <span>Care AI is checking details...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Contextual Action Bar (Photo Upload & Expected Input Helper) */}
      {(expectMeta || showPhotoStrip) && (
        <div
          style={{
            padding: '10px 16px',
            background: 'var(--bg-card-warm)',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flexShrink: 0,
          }}
        >
          {expectMeta && (
            <div style={{ fontSize: '0.76rem', color: 'var(--text-body)', lineHeight: 1.4 }}>
              <strong style={{ color: '#D97706' }}>{expectMeta.title}:</strong> {expectMeta.hint}
            </div>
          )}

          {showPhotoStrip && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                style={{ display: 'none' }}
              />
              {!attachedPhoto ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px dashed rgba(217, 119, 6, 0.5)',
                    color: '#D97706',
                    borderRadius: 10,
                    padding: '6px 12px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Camera size={14} /> Attach Tiffin Photo Proof (Optional)
                </button>
              ) : (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    padding: '4px 8px',
                    borderRadius: 10,
                    fontSize: '0.75rem',
                  }}
                >
                  <img
                    src={attachedPhoto.dataUrl}
                    alt="Preview"
                    style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }}
                  />
                  <span style={{ color: 'var(--text-heading)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {attachedPhoto.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedPhoto(null)}
                    aria-label="Remove attached photo"
                    style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', display: 'flex' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Human Specialist Escape Hatch */}
      {!liveTicket && messages.length > 1 && (
        <div
          style={{
            padding: '7px 16px',
            background: 'rgba(217, 119, 6, 0.06)',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Need urgent human help?
          </span>
          <button
            type="button"
            onClick={triggerManualEscalation}
            style={{
              background: 'none',
              border: 'none',
              color: '#D97706',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Phone size={13} /> Connect Support Specialist
          </button>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSend}
        style={{
          padding: '12px 16px calc(14px + env(safe-area-inset-bottom, 0px))',
          borderTop: '1px solid var(--border-light)',
          display: 'flex',
          gap: 10,
          background: 'var(--bg-card)',
          flexShrink: 0,
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            String(liveTicket?.status || '').toLowerCase() === 'open'
              ? `Reply to Specialist on #${liveTicket.id}...`
              : expectMeta
              ? expectMeta.placeholder
              : 'Describe your issue (e.g. spilled curry, UTR, late)...'
          }
          style={{
            flex: 1,
            minWidth: 0,
            background: 'var(--bg-page)',
            border: '1px solid var(--border-light)',
            borderRadius: 14,
            padding: '11px 14px',
            color: 'var(--text-heading)',
            fontSize: '0.95rem',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          aria-label="Send message"
          className="btn-saffron"
          style={{
            padding: '0 16px',
            borderRadius: 14,
            minHeight: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Send size={17} />
        </button>
      </form>
    </div>
  );
};
