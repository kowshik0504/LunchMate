import React from 'react';
import { ArrowLeft, Sparkles, Lock, ShieldCheck, Clock } from 'lucide-react';
import logoIcon from '../../assets/logo_icon.jpg';
import { SLIDES, ROLES } from './authConstants';

/** Fullscreen animated food photography backdrop + vignette overlay. */
export const LoginBackdrop = ({ currentSlide, roleGlow }) => (
  <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', zIndex: 0 }}>
    {SLIDES.map((slide, index) => {
      const isActive = currentSlide === index;
      return (
        <div
          key={slide.id}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `url(${slide.src})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: isActive ? 1 : 0,
            transform: isActive ? 'scale(1.04)' : 'scale(1)',
            transition: 'opacity 1.2s cubic-bezier(0.4, 0, 0.2, 1), transform 6s cubic-bezier(0.25, 1, 0.5, 1)',
          }}
        />
      );
    })}

    <div style={{
      position: 'absolute',
      inset: 0,
      background: 'radial-gradient(ellipse at center, rgba(18, 12, 6, 0.28) 0%, rgba(10, 6, 3, 0.62) 100%)',
      pointerEvents: 'none',
    }} />

    <div style={{
      position: 'absolute',
      top: '25%',
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'min(92vw, 550px)',
      height: 'min(92vw, 550px)',
      borderRadius: '50%',
      background: `radial-gradient(circle, ${roleGlow} 0%, transparent 70%)`,
      filter: 'blur(60px)',
      opacity: 0.45,
      pointerEvents: 'none',
      transition: 'background 0.8s ease',
    }} />
  </div>
);

/** Top bar, frosted logo plate, role tabs, and Sign In / Sign Up mode switcher. */
export const LoginHeaderSection = ({
  role,
  selectedRole,
  authMode,
  pendingGoogleAuth,
  handleBack,
  handleRoleSelect,
  onSelectSignIn,
  onSelectSignUp,
}) => (
  <>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
      <button
        type="button"
        onClick={handleBack}
        style={{
          background: 'rgba(255,255,255,0.08)',
          border: '1px solid rgba(255,255,255,0.16)',
          borderRadius: 14,
          padding: '7px 14px',
          color: '#FEFEFE',
          fontSize: '0.8rem',
          fontWeight: 800,
          fontFamily: 'var(--font-ui)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          backdropFilter: 'blur(10px)',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = role.color;
          e.currentTarget.style.color = '#FFFFFF';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
          e.currentTarget.style.color = '#FEFEFE';
        }}
      >
        <ArrowLeft size={14} /> Back to Home
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{
          background: role.bg,
          border: `1px solid ${role.border}`,
          color: role.color,
          fontSize: '0.72rem',
          fontWeight: 800,
          padding: '5px 12px',
          borderRadius: 20,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: role.color, display: 'inline-block' }} />
          {role.portalTitle}
        </span>
      </div>
    </div>

    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      marginBottom: 20,
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: 24,
      padding: '18px 24px 16px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.1)',
    }}>
      <div style={{
        position: 'relative',
        width: 68,
        height: 68,
        borderRadius: 20,
        background: '#FFFFFF',
        padding: 4,
        border: `2.5px solid ${role.color}`,
        boxShadow: `0 12px 32px ${role.glow}, 0 2px 8px rgba(0,0,0,0.15)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
      }}>
        <img
          src={logoIcon}
          alt="LunchMate Logo"
          style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 14 }}
        />
      </div>
      <div style={{
        fontFamily: "'Playfair Display', serif",
        fontSize: '1.85rem',
        fontWeight: 800,
        color: '#FEFEFE',
        letterSpacing: '-0.02em',
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        lineHeight: 1,
      }}>
        Lunch<span style={{ color: role.color, transition: 'color 0.3s ease' }}>Mate</span>
      </div>
      <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.86rem', marginTop: 6, fontWeight: 700, textAlign: 'center' }}>
        {authMode === 'signin' ? (
          <>Sign in to access your <strong style={{ color: role.color }}>{role.label}</strong> dashboard</>
        ) : (
          <>Create your <strong style={{ color: role.color }}>{role.label}</strong> account in seconds</>
        )}
      </p>
    </div>

    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: selectedRole.id === 'admin' ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: 8 }}>
        {ROLES.filter((r) => r.id !== 'admin' || selectedRole.id === 'admin').map((r) => {
          const Icon = r.icon;
          const isActive = selectedRole.id === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => handleRoleSelect(r)}
              style={{
                background: isActive ? r.bg : 'rgba(255, 255, 255, 0.05)',
                border: isActive ? `2px solid ${r.color}` : '1px solid rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                borderRadius: 18,
                padding: '12px 8px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
                transform: isActive ? 'translateY(-2px)' : 'translateY(0)',
                boxShadow: isActive ? `0 8px 24px ${r.glow}, inset 0 1px 1px #FFFFFF` : 'none',
              }}
            >
              <div style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: isActive ? r.gradient : 'rgba(255,255,255,0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.6)',
                boxShadow: isActive ? `0 4px 12px ${r.glow}` : 'none',
                transition: 'all 0.25s ease',
              }}>
                <Icon size={17} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: isActive ? '#FEFEFE' : 'rgba(255,255,255,0.7)', fontSize: '0.82rem', fontWeight: 800 }}>
                  {r.label}
                </div>
                <div style={{ color: isActive ? r.color : 'rgba(255,255,255,0.45)', fontSize: '0.64rem', fontWeight: 700, marginTop: 1 }}>
                  {r.tagline}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>

    <div style={{
      display: 'flex',
      background: 'rgba(0, 0, 0, 0.35)',
      padding: 4,
      borderRadius: 16,
      marginBottom: 18,
      border: '1px solid rgba(255,255,255,0.1)',
    }}>
      <button
        type="button"
        onClick={onSelectSignIn}
        style={{
          flex: 1,
          padding: '9px 12px',
          borderRadius: 12,
          border: 'none',
          background: authMode === 'signin' ? role.bg : 'transparent',
          color: authMode === 'signin' ? '#FEFEFE' : 'rgba(255,255,255,0.6)',
          fontWeight: 800,
          fontSize: '0.84rem',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          boxShadow: authMode === 'signin' ? `0 2px 8px ${role.glow}` : 'none',
        }}
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={onSelectSignUp}
        style={{
          flex: 1,
          padding: '9px 12px',
          borderRadius: 12,
          border: 'none',
          background: authMode === 'signup' ? role.bg : 'transparent',
          color: authMode === 'signup' ? '#FEFEFE' : 'rgba(255,255,255,0.6)',
          fontWeight: 800,
          fontSize: '0.84rem',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          boxShadow: authMode === 'signup' ? `0 2px 8px ${role.glow}` : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <Sparkles size={13} color={role.color} /> {pendingGoogleAuth ? 'Complete Enrollment' : 'Sign Up (New User)'}
      </button>
    </div>
  </>
);

/** Bottom trust strip & verification credentials pill. */
export const LoginTrustFooter = () => (
  <div style={{
    marginTop: 20,
    paddingTop: 16,
    borderTop: '1px solid rgba(255,255,255,0.1)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
  }}>
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      background: 'rgba(249,115,22,0.18)',
      border: '1.5px solid rgba(249,115,22,0.45)',
      borderRadius: 22,
      padding: '6px 18px',
      boxShadow: '0 4px 14px rgba(249,115,22,0.15)',
    }}>
      <span style={{ fontSize: '0.9rem' }}>🍱</span>
      <span style={{ color: '#EA580C', fontSize: '0.78rem', fontWeight: 900, letterSpacing: '0.07em', textTransform: 'uppercase' }}>
        100% Real Home Food
      </span>
    </div>

    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      background: 'rgba(0, 0, 0, 0.38)',
      backdropFilter: 'blur(10px)',
      WebkitBackdropFilter: 'blur(10px)',
      border: '1px solid rgba(255,255,255,0.12)',
      borderRadius: 14,
      padding: '9px 16px',
      color: '#F1F5F9',
      fontSize: '0.78rem',
      fontFamily: 'var(--font-ui)',
      fontWeight: 800,
      width: '100%',
      flexWrap: 'wrap',
    }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
        <Lock size={13} color="#059669" strokeWidth={2.6} /> 256-Bit Encrypted
      </span>
      <span style={{ color: 'rgba(255,255,255,0.3)' }}>•</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
        <ShieldCheck size={14} color="#059669" strokeWidth={2.6} /> Verified Delivery Partners
      </span>
      <span style={{ color: 'rgba(255,255,255,0.3)' }}>•</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
        <Clock size={13} color="#EA580C" strokeWidth={2.6} /> Double OTP
      </span>
    </div>
  </div>
);
