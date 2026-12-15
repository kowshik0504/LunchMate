import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, X, AlertTriangle } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';

export const HolidayPauseModal = ({
  isOpen,
  onClose,
  darkMode,
  holidayPauseConfig,
  parentProfile,
  onConfirmHolidayPause,
  onConfirmCustomHoliday,
  customStartDate,
  setCustomStartDate,
  customEndDate,
  setCustomEndDate,
  calculateDateDiffDays,
  presets
}) => {
  const appState = useAppState() || {};
  const isPreviousDayLeaveAllowed = appState.isPreviousDayLeaveAllowed;
  const acceptTerms = appState.acceptTerms;

  const [leaveTermsAccepted, setLeaveTermsAccepted] = useState(false);
  const [leaveError, setLeaveError] = useState('');

  // Prevent background scroll / swipe bleed when Holiday modal is open
  useEffect(() => {
    if (isOpen) {
      setLeaveTermsAccepted(false);
      setLeaveError('');
      const prevOverflow = document.body.style.overflow;
      const prevTouch = document.body.style.touchAction;
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
      return () => {
        document.body.style.overflow = prevOverflow;
        document.body.style.touchAction = prevTouch;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const dailyRate = parentProfile?.dailyRate || 50;
  const now = new Date();
  const toLocalYmd = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const tomorrowObj = new Date(now);
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowYmd = toLocalYmd(tomorrowObj);
  const dayAfterObj = new Date(now);
  dayAfterObj.setDate(dayAfterObj.getDate() + 2);
  const dayAfterYmd = toLocalYmd(dayAfterObj);

  const checkDateAllowed = (dateStr) => {
    if (typeof isPreviousDayLeaveAllowed === 'function') {
      const res = isPreviousDayLeaveAllowed(dateStr, now);
      return typeof res === 'object' ? Boolean(res?.allowed) : Boolean(res);
    }
    if (!dateStr) return false;
    const todayYmd = toLocalYmd(now);
    if (dateStr <= todayYmd) return false;
    if (dateStr === tomorrowYmd && now.getHours() >= 21) return false;
    return true;
  };

  const tomorrowCutoffOpen = checkDateAllowed(tomorrowYmd);
  const minAllowedDate = tomorrowCutoffOpen ? tomorrowYmd : dayAfterYmd;

  const handlePresetSelect = (preset) => {
    setLeaveError('');
    if (!leaveTermsAccepted) {
      setLeaveError('Please confirm the Leave Cutoff & Wallet Rollover Terms checkbox below first.');
      return;
    }
    if (preset.id === 'tomorrow' && !tomorrowCutoffOpen) {
      setLeaveError('9:00 PM cutoff has passed for tomorrow. Leave can only be applied for day-after-tomorrow or later.');
      return;
    }
    if (typeof acceptTerms === 'function') acceptTerms('holidayPause');
    onConfirmHolidayPause({
      ...preset,
      startDate: preset.id === 'tomorrow' ? tomorrowYmd : minAllowedDate,
      endDate: preset.id === 'tomorrow' ? tomorrowYmd : minAllowedDate,
      termsAccepted: true,
    });
  };

  const handleCustomSelect = () => {
    setLeaveError('');
    if (!leaveTermsAccepted) {
      setLeaveError('Please confirm the Leave Cutoff & Wallet Rollover Terms checkbox below first.');
      return;
    }
    if (!checkDateAllowed(customStartDate)) {
      setLeaveError('Selected start date violates the previous-day 9:00 PM leave cutoff. Choose a valid future date.');
      return;
    }
    if (customEndDate < customStartDate) {
      setLeaveError('End date cannot be earlier than start date.');
      return;
    }
    if (typeof acceptTerms === 'function') acceptTerms('holidayPause');
    onConfirmCustomHoliday();
  };

  return createPortal(
    <div 
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 99999999,
        background: 'rgba(0, 0, 0, 0.78)', backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        overflowY: 'auto', WebkitOverflowScrolling: 'touch',
        overscrollBehavior: 'contain', padding: '36px 16px 60px 16px'
      }}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="card-lift"
        style={{
          background: darkMode ? '#121826' : '#FFFFFF',
          border: darkMode ? '1.5px solid rgba(234,88,12,0.35)' : '1.5px solid #FED7AA',
          borderRadius: 24, padding: '28px 24px', maxWidth: 500, width: '100%',
          boxShadow: '0 24px 60px rgba(0,0,0,0.5)', position: 'relative',
          margin: 'auto 0'
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute', top: 18, right: 18,
            background: darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
            border: 'none', borderRadius: 10, width: 34, height: 34,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text-muted)'
          }}
          title="Close Window (Esc)"
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(234,88,12,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EA580C' }}>
            <Calendar size={22} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)' }}>
              School Holiday Auto-Pause
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Pause lunchbox deliveries with 100% wallet credit rollover.
            </p>
          </div>
        </div>

        {/* Previous-Day 9:00 PM Cutoff Notice */}
        <div style={{
          background: tomorrowCutoffOpen ? (darkMode ? 'rgba(16,185,129,0.1)' : '#ECFDF5') : (darkMode ? 'rgba(239,68,68,0.12)' : '#FEF2F2'),
          border: `1px solid ${tomorrowCutoffOpen ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.4)'}`,
          borderRadius: 12,
          padding: '10px 14px',
          fontSize: '0.76rem',
          fontWeight: 700,
          color: tomorrowCutoffOpen ? '#059669' : '#DC2626',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>
            {tomorrowCutoffOpen
              ? 'Previous-day leave cutoff active: Apply before 9:00 PM today to skip tomorrow & roll over 100% fee to wallet.'
              : '9:00 PM cutoff passed for tomorrow! Tomorrow is already locked for dispatch; you can schedule leave starting day-after-tomorrow.'}
          </span>
        </div>

        {/* 3 Options: Tomorrow Holiday, Saturday & Sunday Holiday, Custom Holiday */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, margin: '14px 0 16px' }}>
          {/* Option 1: Tomorrow Holiday */}
          {(() => {
            const preset = presets[0];
            const refund = preset.days * dailyRate;
            const isSelected = holidayPauseConfig.selectedPresetId === 'tomorrow';
            return (
              <div
                key="tomorrow"
                onClick={() => handlePresetSelect(preset)}
                className="card-lift"
                style={{
                  padding: '14px 18px', borderRadius: 16,
                  cursor: tomorrowCutoffOpen ? 'pointer' : 'not-allowed',
                  opacity: tomorrowCutoffOpen ? 1 : 0.55,
                  border: isSelected ? '2px solid #EA580C' : (darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0'),
                  background: isSelected 
                    ? (darkMode ? 'rgba(234,88,12,0.12)' : '#FFF7ED') 
                    : (darkMode ? 'rgba(255,255,255,0.02)' : '#F8FAFC'),
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  transition: 'all 0.2s ease'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                    {preset.name} {!tomorrowCutoffOpen && '(Cutoff Passed)'}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {preset.dates} • Resumes on {preset.resumes}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#10B981' }}>
                    +₹{refund}.00
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#EA580C', fontWeight: 800 }}>
                    1 Day Saved
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Option 2: Saturday & Sunday Holiday */}
          {(() => {
            const preset = presets[1];
            const refund = preset.days * dailyRate;
            const isSelected = holidayPauseConfig.selectedPresetId === 'weekend';
            return (
              <div
                key="weekend"
                onClick={() => handlePresetSelect(preset)}
                className="card-lift"
                style={{
                  padding: '14px 18px', borderRadius: 16, cursor: 'pointer',
                  border: isSelected ? '2px solid #EA580C' : (darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0'),
                  background: isSelected 
                    ? (darkMode ? 'rgba(234,88,12,0.12)' : '#FFF7ED') 
                    : (darkMode ? 'rgba(255,255,255,0.02)' : '#F8FAFC'),
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  transition: 'all 0.2s ease'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                    {preset.name}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {preset.dates} • Resumes on {preset.resumes}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#10B981' }}>
                    +₹{refund}.00
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#EA580C', fontWeight: 800 }}>
                    2 Days Saved
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Option 3: Custom Holiday (Calendar Date Picker) */}
          {(() => {
            const customDays = calculateDateDiffDays(customStartDate, customEndDate);
            const refund = customDays * dailyRate;
            const isSelected = holidayPauseConfig.selectedPresetId === 'custom';
            return (
              <div
                key="custom"
                style={{
                  padding: '16px 18px', borderRadius: 16,
                  border: isSelected ? '2px solid #EA580C' : (darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0'),
                  background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                  display: 'flex', flexDirection: 'column', gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                      Custom Holiday
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      Choose start and end date from calendar
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#10B981' }}>
                      +₹{refund}.00
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#EA580C', fontWeight: 800 }}>
                      {customDays} Days Saved
                    </div>
                  </div>
                </div>

                {/* Dual Calendar Inputs */}
                <div className="lm-grid-2-compact" style={{ marginTop: 4 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                      Start Date
                    </label>
                    <input
                      type="date"
                      className="field-input"
                      value={customStartDate}
                      min={minAllowedDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', fontSize: '0.84rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                      End Date
                    </label>
                    <input
                      type="date"
                      className="field-input"
                      value={customEndDate}
                      min={customStartDate || minAllowedDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', fontSize: '0.84rem' }}
                    />
                  </div>
                </div>

                {/* Confirm Custom Pause Button */}
                <button
                  type="button"
                  onClick={handleCustomSelect}
                  style={{
                    width: '100%', padding: '10px', borderRadius: 10,
                    background: '#EA580C', border: 'none', color: '#FFF',
                    fontSize: '0.84rem', fontWeight: 800, cursor: 'pointer',
                    transition: 'opacity 0.2s ease', marginTop: 4,
                    opacity: leaveTermsAccepted ? 1 : 0.7
                  }}
                >
                  Confirm Custom Pause ({customDays} Days • +₹{refund}.00)
                </button>
              </div>
            );
          })()}
        </div>

        {/* Mandatory Leave Policy T&C Confirmation */}
        <label style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          padding: '10px 12px',
          borderRadius: 12,
          background: darkMode ? 'rgba(234,88,12,0.08)' : '#FFF7ED',
          border: `1px solid ${leaveTermsAccepted ? 'rgba(16,185,129,0.45)' : 'rgba(234,88,12,0.35)'}`,
          cursor: 'pointer',
          fontSize: '0.76rem',
          lineHeight: 1.4,
          color: darkMode ? '#E2E8F0' : '#334155',
          marginBottom: 12,
        }}>
          <input
            type="checkbox"
            checked={leaveTermsAccepted}
            onChange={(e) => {
              setLeaveTermsAccepted(e.target.checked);
              if (e.target.checked) setLeaveError('');
            }}
            style={{ marginTop: 2, accentColor: '#EA580C', cursor: 'pointer' }}
          />
          <span>
            I accept the <strong>LunchMate Leave Cutoff Policy</strong>: leave must be submitted before <strong>9:00 PM the previous day</strong>, my assigned driver will automatically skip tomorrow&apos;s pickup, and 100% of the daily fee rolls over to my Wallet.
          </span>
        </label>

        {leaveError && (
          <div style={{ color: '#EF4444', fontSize: '0.76rem', fontWeight: 800, marginBottom: 12 }}>
            ⚠️ {leaveError}
          </div>
        )}

        <div style={{ background: darkMode ? 'rgba(234,88,12,0.08)' : '#FFF7ED', padding: '12px 16px', borderRadius: 12, fontSize: '0.78rem', color: '#EA580C', lineHeight: 1.4, marginBottom: 18 }}>
          <strong>Wallet Rollover Guarantee:</strong> While paused, no lunchbox is packed and no driver is dispatched. Your daily meal fee rolls over automatically to your wallet.
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            width: '100%', padding: '12px', borderRadius: 12,
            background: darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
            border: 'none', color: 'var(--text-heading)', fontWeight: 800, fontSize: '0.88rem',
            cursor: 'pointer'
          }}
        >
          Close Without Changing
        </button>
      </div>
    </div>,
    document.body
  );
};
