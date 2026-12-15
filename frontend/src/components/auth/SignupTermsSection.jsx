import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

/**
 * Mandatory Sign-Up Terms & Conditions checkbox + full study modal for Parents and Drivers.
 */
export const SignupTermsSection = ({
  roleId,
  accepted,
  setAccepted,
  showModal,
  setShowModal,
}) => (
  <>
    <div
      style={{
        background: 'rgba(255,255,255,0.05)',
        border: accepted ? '1.5px solid rgba(16,185,129,0.55)' : '1.5px solid rgba(249,115,22,0.45)',
        borderRadius: 14,
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
      }}
    >
      <input
        type="checkbox"
        id="signup-terms-checkbox"
        data-testid="signup-terms-checkbox"
        checked={accepted}
        onChange={(e) => setAccepted(e.target.checked)}
        style={{ width: 18, height: 18, marginTop: 2, accentColor: '#10B981', cursor: 'pointer', flexShrink: 0 }}
      />
      <label htmlFor="signup-terms-checkbox" style={{ color: 'rgba(255,255,255,0.88)', fontSize: '0.77rem', lineHeight: 1.5, cursor: 'pointer' }}>
        I have read and accept the{' '}
        <button
          type="button"
          onClick={() => setShowModal(true)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#F97316',
            fontWeight: 800,
            textDecoration: 'underline',
            cursor: 'pointer',
            fontSize: '0.77rem',
          }}
        >
          LunchMate {roleId === 'driver' ? 'Driver' : 'Parent'} Terms &amp; Safety Conditions
        </button>
        , including the off-app payment disclaimer, OTP verification, and {roleId === 'driver' ? 'vehicle/timing & tiffin fine policy' : 'previous-day 9 PM leave cutoff'}.
      </label>
    </div>

    {showModal && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="LunchMate Terms and Conditions"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.75)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <div
          style={{
            width: 'min(100%, 560px)',
            maxHeight: '85vh',
            overflowY: 'auto',
            background: '#0F172A',
            border: '1.5px solid rgba(249,115,22,0.45)',
            borderRadius: 20,
            padding: 22,
            color: '#F8FAFC',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, fontSize: '1rem', color: '#F97316' }}>
              <ShieldCheck size={20} /> LunchMate Terms, Safety &amp; Escrow Policy
            </div>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              aria-label="Close terms"
              style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: '#FFF', borderRadius: 8, padding: 6, cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ fontSize: '0.82rem', lineHeight: 1.6, color: '#CBD5E1', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <strong style={{ color: '#F87171' }}>1. Strict Off-App Contact &amp; Cash Payment Disclaimer:</strong>{' '}
              LunchMate is <strong>not responsible</strong> for any direct phone arrangements, off-app agreements, or cash/UPI payments made directly between Parents and Drivers outside the official LunchMate app and Escrow system. Unverified off-app deals void all safety cover, tiffin insurance, and dispute support.
            </div>
            <div>
              <strong style={{ color: '#38BDF8' }}>2. Parent Responsibilities:</strong>{' '}
              Keep the tiffin box packed before the scheduled pickup slot, share the dynamic 4-digit Pickup OTP only at doorstep handover, and apply holiday/leave pauses before <strong>9:00 PM the previous day</strong> so your driver/floater is notified in advance.
            </div>
            <div>
              <strong style={{ color: '#34D399' }}>3. Driver Pre-Trip Vehicle, Traffic &amp; Multi-School Timing Check:</strong>{' '}
              Before starting or accepting routes, drivers must inspect their vehicle condition, fuel, and live traffic, confirm Google Maps directions, and verify that existing accepted students&apos; school lunch bell timings do not clash with new routes.
            </div>
            <div>
              <strong style={{ color: '#FBBF24' }}>4. Tiffin Handling, Late Delivery &amp; Damage Fines:</strong>{' '}
              Boxes must be carried upright inside insulated bags. Unexcused delivery after the school lunch bell incurs a <strong>₹50 late-delivery fine</strong>; container damage or non-delivery triggers a <strong>₹150–₹500 deduction</strong> (up to container replacement value) and suspension review.
            </div>
            <div>
              <strong style={{ color: '#A78BFA' }}>5. Main Driver + Backup Floater &amp; Gate Security OTP:</strong>{' '}
              Every route confirms a Main Driver and a Backup Floater. Daily payout is credited to the Driver&apos;s App Wallet only after School Gate Security OTP verification.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 6 }}>
            <button
              type="button"
              onClick={() => {
                setAccepted(true);
                setShowModal(false);
              }}
              style={{
                background: 'linear-gradient(135deg, #10B981, #059669)',
                color: '#FFF',
                border: 'none',
                borderRadius: 12,
                padding: '10px 18px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              I Understand &amp; Accept Terms
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
