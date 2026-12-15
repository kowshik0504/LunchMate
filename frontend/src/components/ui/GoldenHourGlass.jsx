import React, { useState, useRef } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import parentHeroImg from '../../assets/parent_hero_3d.jpg';

const ROLE_GRADIENTS = {
  parent: 'var(--grad-parent)',
  driver: 'var(--grad-driver)',
  success: 'var(--grad-success)',
  report: 'var(--grad-report)',
  wallet: 'var(--grad-wallet)',
  alert: 'var(--grad-alert)',
};

const ROLE_GLOWS = {
  parent: 'rgba(249, 115, 22, 0.28)',
  driver: 'rgba(13, 148, 136, 0.28)',
  success: 'rgba(16, 185, 129, 0.26)',
  report: 'rgba(139, 92, 246, 0.26)',
  wallet: 'rgba(245, 158, 11, 0.26)',
  alert: 'rgba(239, 68, 68, 0.26)',
};

/** Golden Hour Aurora 3-blob drifting backdrop. */
export const AuroraBackdrop = () => (
  <div className="lm-aurora-blobs" aria-hidden="true">
    <div
      className="lm-aurora-blob"
      style={{
        top: '-10%',
        left: '-8%',
        width: 'min(65vw, 560px)',
        height: 'min(65vw, 560px)',
        background: 'radial-gradient(circle, #F97316 0%, #FDBA74 45%, transparent 75%)',
      }}
    />
    <div
      className="lm-aurora-blob"
      style={{
        top: '28%',
        left: '34%',
        width: 'min(60vw, 520px)',
        height: 'min(60vw, 520px)',
        background: 'radial-gradient(circle, #FB7185 0%, #FDBA74 45%, transparent 75%)',
        animationDelay: '-15s',
      }}
    />
    <div
      className="lm-aurora-blob"
      style={{
        bottom: '-12%',
        right: '-6%',
        width: 'min(62vw, 540px)',
        height: 'min(62vw, 540px)',
        background: 'radial-gradient(circle, #0D9488 0%, #5EEAD4 45%, transparent 75%)',
        animationDelay: '-28s',
      }}
    />
  </div>
);

/** Polymorphic frosted-glass surface with role-colored top glow strip. */
export const GlassCard = ({
  children,
  accent = 'parent',
  clay = false,
  inset = false,
  className = '',
  style = {},
  ...rest
}) => (
  <div
    className={`${inset ? 'glass--inset' : 'glass'} ${clay ? 'glass--clay' : ''} ${className}`}
    style={{
      '--role-glow': ROLE_GLOWS[accent] || ROLE_GLOWS.parent,
      padding: 'clamp(18px, 2.5vw, 26px)',
      ...style,
    }}
    {...rest}
  >
    {!inset && (
      <div
        className="glass-top-strip"
        style={{ background: ROLE_GRADIENTS[accent] || ROLE_GRADIENTS.parent }}
        aria-hidden="true"
      />
    )}
    {children}
  </div>
);

export const GradientButton = ({
  children,
  accent = 'parent',
  clay = true,
  className = '',
  style = {},
  ...rest
}) => (
  <button
    className={`${clay ? 'glass--clay' : ''} ${className}`}
    style={{
      border: 'none',
      borderRadius: 9999,
      background: ROLE_GRADIENTS[accent] || ROLE_GRADIENTS.parent,
      color: '#FFFFFF',
      fontFamily: 'var(--font-ui)',
      fontWeight: 800,
      padding: '12px 22px',
      cursor: rest.disabled ? 'not-allowed' : 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      opacity: rest.disabled ? 0.55 : 1,
      ...style,
    }}
    {...rest}
  >
    {children}
  </button>
);

export const StatPill = ({ label, value, accent = 'parent', icon }) => (
  <span
    className="glass--inset"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '5px 12px',
      borderRadius: 9999,
      fontSize: '0.78rem',
      fontWeight: 800,
      color: 'var(--text-heading)',
    }}
  >
    {icon}
    <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>{label}:</span>
    <span className="lm-mono" style={{ background: ROLE_GRADIENTS[accent], WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
      {value}
    </span>
  </span>
);

export const SegmentedControl = ({ options = [], value, onChange, accent = 'parent' }) => (
  <div
    className="glass--inset"
    role="tablist"
    style={{ display: 'inline-flex', padding: 4, borderRadius: 9999, gap: 4 }}
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange?.(opt.value)}
          style={{
            border: 'none',
            borderRadius: 9999,
            padding: '7px 14px',
            fontSize: '0.8rem',
            fontWeight: 800,
            cursor: 'pointer',
            background: active ? ROLE_GRADIENTS[accent] : 'transparent',
            color: active ? '#FFFFFF' : 'var(--text-muted)',
            transition: 'all 0.25s var(--ease-expo)',
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const OtpInput = ({ length = 4, value = '', onChange, ariaLabelPrefix = 'OTP digit' }) => {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => { refs.current[idx] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          aria-label={`${ariaLabelPrefix} ${idx + 1}`}
          value={d}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, '').slice(-1);
            const next = [...digits];
            next[idx] = ch;
            onChange?.(next.join(''));
            if (ch && idx < length - 1) refs.current[idx + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
              refs.current[idx - 1]?.focus();
            }
          }}
          className="glass--inset lm-mono"
          style={{
            width: 44,
            height: 48,
            textAlign: 'center',
            fontSize: '1.2rem',
            fontWeight: 800,
            color: 'var(--text-heading)',
            borderRadius: 14,
          }}
        />
      ))}
    </div>
  );
};

export const Sheet = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Modal'}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(10, 11, 20, 0.68)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <GlassCard
        accent="parent"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(100%, 560px)', maxHeight: '86vh', overflowY: 'auto' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </GlassCard>
    </div>
  );
};

/** Radial SVG Progress Ring for active pass days remaining. */
export const ProgressRing = ({ value = 0, max = 60, size = 76, stroke = 7, label }) => {
  const safeMax = Math.max(1, max);
  const pct = Math.min(1, Math.max(0, value / safeMax));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id="lmRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#lmRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s var(--ease-expo)' }}
        />
      </svg>
      <div style={{ position: 'absolute', textAlign: 'center', lineHeight: 1.05 }}>
        <div className="lm-mono" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-heading)' }}>
          {label ?? `${value}d`}
        </div>
      </div>
    </div>
  );
};

/** Animated 5-step Journey Stepper with gliding tiffin marker. */
export const Stepper = ({ steps = [], activeIndex = 0 }) => {
  const pct = steps.length > 1 ? Math.min(100, Math.max(0, (activeIndex / (steps.length - 1)) * 100)) : 0;
  return (
    <div style={{ position: 'relative', padding: '14px 4px 4px' }}>
      <div style={{ position: 'relative', height: 6, borderRadius: 9999, background: 'rgba(148,163,184,0.22)', margin: '0 14px 16px' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            borderRadius: 9999,
            background: 'linear-gradient(90deg, #10B981 0%, #F97316 100%)',
            transition: 'width 0.6s var(--ease-expo)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: `${pct}%`,
            transform: 'translate(-50%, -50%)',
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '2.5px solid #F97316',
            boxShadow: '0 4px 14px rgba(249,115,22,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.85rem',
            transition: 'left 0.6s var(--ease-expo)',
          }}
          aria-hidden="true"
        >
          🍱
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, steps.length)}, minmax(0, 1fr))`, gap: 6 }}>
        {steps.map((step, idx) => {
          const done = idx < activeIndex;
          const current = idx === activeIndex;
          return (
            <div key={step} style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: 20,
                  height: 20,
                  margin: '0 auto 5px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: done ? '#10B981' : current ? '#F97316' : 'rgba(148,163,184,0.25)',
                  color: '#FFFFFF',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  boxShadow: current ? '0 0 0 5px rgba(249,115,22,0.22)' : 'none',
                  transition: 'all 0.3s ease',
                }}
              >
                {done ? <CheckCircle2 size={12} /> : idx + 1}
              </div>
              <div style={{
                fontSize: '0.72rem',
                fontWeight: current || done ? 800 : 600,
                color: current ? '#F97316' : done ? '#10B981' : 'var(--text-muted)',
                lineHeight: 1.2,
              }}>
                {step}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Toast = ({ message, type = 'success' }) => (
  <div className="glass" style={{ padding: '12px 16px', borderRadius: 16, fontWeight: 700, fontSize: '0.86rem', color: type === 'error' ? '#EF4444' : '#10B981' }}>
    {message}
  </div>
);

export const Skeleton = ({ height = 20, width = '100%', darkMode = false }) => (
  <div className={`lm-skeleton ${darkMode ? 'lm-skeleton-dark' : 'lm-skeleton-light'}`} style={{ height, width }} />
);

/** Floating original 3D tiffin box photo (`parent_hero_3d.jpg`) with animated border glow & orbital halo. */
export const TiffinIllustration = () => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const ref = useRef(null);
  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        if (!ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 12;
        const y = ((e.clientY - r.top) / r.height - 0.5) * -12;
        setTilt({ x, y });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 6,
        position: 'relative',
        width: '100%',
      }}
    >
      {/* Pulsing ambient aura */}
      <div
        style={{
          position: 'absolute',
          inset: -6,
          borderRadius: 24,
          background: 'radial-gradient(circle, rgba(249,115,22,0.34) 0%, rgba(13,148,136,0.16) 60%, transparent 80%)',
          filter: 'blur(18px)',
          animation: 'pulse-glow 4s ease-in-out infinite',
          pointerEvents: 'none',
        }}
      />
      {/* Animated glowing border box around the original tiffin photo */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          borderRadius: 20,
          padding: 2.5,
          background: 'linear-gradient(135deg, #F97316 0%, #FBBF24 25%, #0D9488 50%, #FB923C 75%, #F97316 100%)',
          backgroundSize: '300% 300%',
          animation: 'borderGlowFlow 5s ease infinite',
          transform: `perspective(600px) rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
          transition: 'transform 0.25s ease-out',
          boxShadow: '0 14px 30px rgba(249,115,22,0.28)',
        }}
      >
        <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden' }}>
          <img
            src={parentHeroImg}
            alt="Fresh from Mom's Kitchen — LunchMate Tiffin"
            style={{
              width: '100%',
              display: 'block',
              aspectRatio: '4/3',
              objectFit: 'cover',
              animation: 'slow-zoom 15s ease-in-out infinite alternate',
            }}
          />
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(160deg, rgba(26,18,11,0) 45%, rgba(26,18,11,0.78) 100%)',
          }} />
          <div style={{ position: 'absolute', bottom: 8, left: 10, right: 10 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '0.84rem', fontWeight: 700, fontStyle: 'italic', color: '#FFFFFF' }}>
              Fresh from Mom&apos;s Kitchen
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
              <span className="animate-pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ADE80', display: 'inline-block' }} />
              <span style={{ fontSize: '0.64rem', color: 'rgba(255,255,255,0.82)', fontWeight: 600 }}>Hot • OTP Secured</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
