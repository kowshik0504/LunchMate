import React from 'react';

/**
 * Circular rotating border spinner (inline buttons & compact badges) or concentric dual-ring spinner.
 */
export const CircularSpinner = ({
  size = 16,
  stroke = 2,
  color = '#FFFFFF',
  trackColor = 'rgba(255, 255, 255, 0.25)',
  accentColor = '#10B981',
  variant = 'single',
  label = 'Loading',
}) => {
  if (variant === 'dual') {
    return (
      <span
        role="status"
        aria-label={label}
        className="lm-spinner-dual"
        style={{
          '--lm-size': `${size}px`,
          '--lm-stroke': `${stroke}px`,
          '--lm-color': color,
          '--lm-accent': accentColor,
        }}
      />
    );
  }

  return (
    <span
      role="status"
      aria-label={label}
      className="lm-spinner"
      style={{
        '--lm-size': `${size}px`,
        '--lm-stroke': `${stroke}px`,
        '--lm-color': color,
        '--lm-track': trackColor,
      }}
    />
  );
};

/**
 * Responsive sliding linear loading bar for indeterminate list or page fetches.
 */
export const LinearIndeterminateBar = ({ style }) => (
  <div role="progressbar" aria-busy="true" className="lm-linear-bar" style={style} />
);

/**
 * Responsive shimmer skeleton rows mirroring LunchMate list/combobox cards across all viewports.
 */
export const SkeletonCardList = ({ rows = 3, darkMode = true }) => {
  const modeClass = darkMode ? 'lm-skeleton-dark' : 'lm-skeleton-light';
  return (
    <div
      role="status"
      aria-label="Loading items"
      style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', padding: '4px 2px', boxSizing: 'border-box' }}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 8,
            background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            <div className={`lm-skeleton ${modeClass}`} style={{ width: 16, height: 16, borderRadius: 4, flexShrink: 0 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1, minWidth: 0 }}>
              <div className={`lm-skeleton ${modeClass}`} style={{ height: 11, width: idx % 2 === 0 ? '78%' : '62%', maxWidth: '100%' }} />
              <div className={`lm-skeleton ${modeClass}`} style={{ height: 8, width: '42%', maxWidth: '100%' }} />
            </div>
          </div>
          <div className={`lm-skeleton ${modeClass}`} style={{ width: 44, height: 16, borderRadius: 6, flexShrink: 0 }} />
        </div>
      ))}
    </div>
  );
};

/**
 * Staggered 3-dot wave/typing indicator for chat bubbles and live assistant replies.
 */
export const TypingDotsLoader = ({ color = '#F97316' }) => (
  <span className="lm-typing-dots" style={{ color }} aria-hidden="true">
    <span />
    <span />
    <span />
  </span>
);

/**
 * Determinate SVG circular progress ring (0-100%) scaling cleanly at any viewport.
 */
export const CircularProgressRing = ({
  percent = 0,
  size = 30,
  strokeWidth = 3,
  color = '#F97316',
  trackColor = 'rgba(249, 115, 22, 0.2)',
}) => {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ flexShrink: 0, transform: 'rotate(-90deg)' }}
      aria-label={`${clamped}% complete`}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.35s ease' }}
      />
    </svg>
  );
};

/**
 * Backdrop-blur blocking overlay with centered dual-ring spinner for critical waits.
 */
export const BlockingLoaderOverlay = ({
  isVisible,
  darkMode = true,
  title = 'Processing...',
  subtitle = 'Please wait a moment',
}) => {
  if (!isVisible) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="lm-blocking-overlay"
      style={{
        background: darkMode ? 'rgba(10, 14, 24, 0.78)' : 'rgba(255, 255, 255, 0.85)',
      }}
    >
      <CircularSpinner variant="dual" size={40} stroke={3.5} color="#F97316" accentColor="#10B981" label={title} />
      <div style={{ fontSize: '0.94rem', fontWeight: 900, color: darkMode ? '#FFFFFF' : '#0F172A' }}>
        {title}
      </div>
      {subtitle && (
        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: darkMode ? 'rgba(255,255,255,0.72)' : '#475569', maxWidth: 280 }}>
          {subtitle}
        </div>
      )}
    </div>
  );
};
