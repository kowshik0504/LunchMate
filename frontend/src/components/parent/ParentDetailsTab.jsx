import React from 'react';
import { School, Lock, Compass, RefreshCw, Crosshair, CheckCircle, Edit3, Info } from 'lucide-react';
import { calculateHaversineRoadDistance } from './parentConstants';
import { getShortestCorridorVector } from '../../utils/roadRouting';

const FixedAddressField = ({ darkMode, label, title, value, isMonoAccent }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        fontSize: '0.74rem',
        color: 'var(--text-muted)',
        fontWeight: 800,
        textTransform: 'uppercase',
        marginBottom: 6,
        height: 20,
        whiteSpace: 'nowrap',
      }}
      title={title}
    >
      {label}
    </label>
    <input
      type="text"
      className="field-input"
      value={value}
      readOnly
      disabled
      style={{
        width: '100%',
        height: 42,
        boxSizing: 'border-box',
        background: darkMode ? 'rgba(255,255,255,0.04)' : '#F1F5F9',
        cursor: 'not-allowed',
        color: isMonoAccent ? '#F97316' : 'var(--text-heading)',
        fontFamily: isMonoAccent ? 'monospace' : undefined,
        fontWeight: isMonoAccent ? 800 : 700,
      }}
    />
  </div>
);

/**
 * Parent Details & Registered Home Pickup Hub tab: verified student identity record,
 * permanent doorstep GPS verification card, fixed address fields, and corridor preview.
 */
export const ParentDetailsTab = ({
  darkMode,
  parentProfile,
  hasActiveSubscription,
  setShowSchoolModal,
  isPermanentGpsVerified,
  hubGpsStatus,
  hubGpsAccuracy,
  hubCoords,
  hubLocality,
  detectHubLiveLocation,
  setPinpointTargetContext,
  setShowDoorstepPinpointModal,
  handleRevertToSignupGps,
  handleConfirmPermanentGps,
  hubDoor,
  hubVillage,
  hubCity,
  hubPincode,
  openAddressChangeModal,
  targetSchoolCoords,
}) => {
  const corridorKm = (hubCoords?.lat && hubCoords?.lng && targetSchoolCoords?.lat && targetSchoolCoords?.lng)
    ? calculateHaversineRoadDistance(hubCoords.lat, hubCoords.lng, targetSchoolCoords.lat, targetSchoolCoords.lng)
    : 0;
  const transitMin = corridorKm > 0 ? Math.max(8, Math.round(corridorKm * 3.2 + 3)) : 0;
  const isWithinBase = corridorKm <= 3.0;
  const shortestCorridor = (hubCoords?.lat && hubCoords?.lng && targetSchoolCoords?.lat && targetSchoolCoords?.lng)
    ? getShortestCorridorVector(hubCoords.lat, hubCoords.lng, targetSchoolCoords.lat, targetSchoolCoords.lng, 2.4)
    : null;

  return (
    <div className="card reveal" style={{ padding: '32px 30px', display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, borderBottom: '1px solid var(--border-light)', paddingBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF',
            boxShadow: '0 4px 14px rgba(249, 115, 22, 0.4)',
            fontSize: '1.4rem',
          }}>
            👨‍👩‍👧
          </div>
          <div>
            <h3 style={{ fontSize: '1.35rem', fontFamily: 'var(--font-display)', margin: 0, color: 'var(--text-heading)' }}>
              Parent Details &amp; Registered Home Pickup Hub
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0, marginTop: 3 }}>
              Permanent student enrollment record &amp; real-time doorstep GPS pin used by riders for morning food pickup
            </p>
          </div>
        </div>

        <span style={{
          background: 'rgba(16, 185, 129, 0.12)',
          color: '#059669',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          fontSize: '0.74rem',
          fontWeight: 800,
          padding: '5px 12px',
          borderRadius: 99,
          letterSpacing: '0.04em',
        }}>
          ✅ VERIFIED CUSTOMER PROFILE
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 24 }}>
        <div style={{
          background: darkMode ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
          border: darkMode ? '1.5px solid rgba(255, 255, 255, 0.08)' : '1.5px solid #E2E8F0',
          borderRadius: 20,
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.2rem' }}>🎓</span>
              <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                Student &amp; Parent Identity
              </h4>
            </div>
            <span style={{ background: 'rgba(249, 115, 22, 0.12)', color: '#EA580C', border: '1px solid rgba(249, 115, 22, 0.25)', fontSize: '0.68rem', fontWeight: 800, padding: '3px 8px', borderRadius: 6 }}>
              🔒 FIXED RECORD
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '12px 14px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                Registered Parent Name
              </span>
              <span style={{ fontSize: '0.98rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                {parentProfile?.parentName || 'Parent'}
              </span>
            </div>

            <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '12px 14px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                  Mobile Number
                </span>
                <span style={{ fontSize: '0.96rem', fontWeight: 800, fontFamily: 'monospace', color: 'var(--text-heading)' }}>
                  {parentProfile?.parentPhone ? `+91 ${parentProfile.parentPhone}` : 'Not Provided'}
                </span>
              </div>
              <span style={{ background: 'rgba(16,185,129,0.12)', color: '#059669', fontSize: '0.7rem', fontWeight: 800, padding: '3px 8px', borderRadius: 6 }}>
                {parentProfile?.parentPhone ? '✓ SMS OTP Enabled' : 'Phone Pending'}
              </span>
            </div>

            <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '12px 14px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                Enrolled Student Name
              </span>
              <span style={{ fontSize: '1rem', fontWeight: 900, color: '#F97316' }}>
                {parentProfile?.studentName || 'Not Enrolled Yet'}
              </span>
            </div>

            <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '12px 14px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                  Date of Birth (DOB)
                </span>
                <span style={{ fontSize: '0.94rem', fontWeight: 900, fontFamily: 'monospace', color: 'var(--text-heading)' }}>
                  📅 {parentProfile?.studentDob || 'Not Provided'}
                </span>
              </div>
              <span style={{ background: 'rgba(239,68,68,0.1)', color: '#DC2626', fontSize: '0.68rem', fontWeight: 800, padding: '3px 8px', borderRadius: 6 }}>
                🔒 Permanent ID
              </span>
            </div>

            <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '12px 14px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                  Enrolled School &amp; Grade
                </span>
                <button
                  type="button"
                  onClick={() => setShowSchoolModal(true)}
                  style={{ background: 'none', border: 'none', color: '#F97316', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}
                >
                  Change School ➔
                </button>
              </div>
              <div style={{ fontSize: '0.96rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                🏫 {parentProfile?.schoolName || 'School Not Set'}
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#F97316', marginTop: 4 }}>
                Class: {parentProfile?.studentClass || 'Not Set'} • Lunch: {parentProfile?.lunchTime || '12:30 PM'}
              </div>
            </div>

            <div className="lm-grid-2-compact">
              <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '10px 12px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0' }}>
                <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                  Drop Gate
                </span>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                  {parentProfile?.receptionGate || 'School Gate Reception'}
                </span>
              </div>

              <div style={{ background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF', padding: '10px 12px', borderRadius: 12, border: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0' }}>
                <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
                  Active Plan
                </span>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: hasActiveSubscription ? '#059669' : 'var(--text-muted)' }}>
                  {parentProfile?.subscriptionPlan?.split('(')[0]?.trim() || 'No Active Pass'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSchoolModal(true)}
            className="card-lift"
            style={{
              background: 'linear-gradient(135deg, rgba(249,115,22,0.12) 0%, rgba(234,88,12,0.06) 100%)',
              border: '1.5px solid rgba(249,115,22,0.3)',
              color: '#F97316',
              borderRadius: 12,
              padding: '12px 16px',
              fontSize: '0.84rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginTop: 'auto',
            }}
          >
            <School size={16} />
            <span>Update Grade / Transfer School</span>
          </button>
        </div>

        <div style={{
          background: darkMode ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
          border: darkMode ? '1.5px solid rgba(255, 255, 255, 0.08)' : '1.5px solid #E2E8F0',
          borderRadius: 20,
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.2rem' }}>🏡</span>
              <div>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                  Registered Doorstep Pickup Hub
                </h4>
                <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  Riders navigate to this exact home coordinate pin for morning tiffin collection
                </p>
              </div>
            </div>
            <span style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', fontSize: '0.72rem', fontWeight: 800, padding: '4px 10px', borderRadius: 8 }}>
              🚗 {parentProfile?.distanceKm || 0} km to School
            </span>
          </div>

          <div style={{
            background: darkMode ? 'rgba(0,0,0,0.45)' : '#FFFFFF',
            border: isPermanentGpsVerified ? '1.5px solid rgba(16, 185, 129, 0.4)' : '1.5px solid rgba(249, 115, 22, 0.5)',
            borderRadius: 16,
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: isPermanentGpsVerified ? '0 4px 16px rgba(16,185,129,0.08)' : '0 4px 16px rgba(249,115,22,0.1)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: hubGpsStatus === 'locating' ? '#F59E0B' : (isPermanentGpsVerified ? '#10B981' : '#F97316'),
                  boxShadow: hubGpsStatus === 'locating' ? '0 0 10px #F59E0B' : (isPermanentGpsVerified ? '0 0 10px #10B981' : '0 0 10px #F97316'),
                  display: 'inline-block',
                  animation: (hubGpsStatus === 'locating' || !isPermanentGpsVerified) ? 'pulse 1s infinite' : 'none',
                }} />
                <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-heading)', letterSpacing: '0.05em' }}>
                  {hubGpsStatus === 'locating'
                    ? '🛰️ Acquiring Real-Time Satellite GPS...'
                    : (isPermanentGpsVerified ? '🔒 Verified Permanent Doorstep GPS Position' : '⚠️ First-Time Setup: Verify & Save Doorstep GPS')}
                </span>
              </div>
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: isPermanentGpsVerified ? '#10B981' : '#F97316',
                background: isPermanentGpsVerified ? 'rgba(16,185,129,0.12)' : 'rgba(249,115,22,0.12)',
                padding: '2px 8px',
                borderRadius: 6,
              }}>
                Accuracy ±{hubGpsAccuracy}m
              </span>
            </div>

            <div style={{
              background: darkMode ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
              borderRadius: 12,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                  Detected Coordinates:
                </span>
                <span style={{ fontSize: '0.78rem', color: '#F97316', fontWeight: 800, fontFamily: 'monospace' }}>
                  {hubCoords?.lat && hubCoords?.lng ? `${hubCoords.lat.toFixed(4)}° N, ${hubCoords.lng.toFixed(4)}° E` : 'Not Pinned Yet'}
                </span>
              </div>
              <div style={{ fontSize: '0.94rem', fontWeight: 800, color: darkMode ? '#FEFEFE' : '#0F172A' }}>
                📍 {hubLocality || 'Detecting doorstep location...'}
              </div>

              {!isPermanentGpsVerified && (
                <div style={{
                  marginTop: 4,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(249,115,22,0.08)',
                  border: '1px solid rgba(249,115,22,0.25)',
                  fontSize: '0.74rem',
                  color: 'var(--text-heading)',
                  lineHeight: 1.4,
                }}>
                  {hubCoords?.lat && parentProfile?.homeCoordinates?.lat && Math.abs(hubCoords.lat - parentProfile.homeCoordinates.lat) < 0.005 && Math.abs(hubCoords.lng - parentProfile.homeCoordinates.lng) < 0.005 ? (
                    <span style={{ color: '#10B981', fontWeight: 700 }}>
                      ✓ Live device GPS matches your registered signup location! Please verify on Google Maps to confirm accuracy, then save as your permanent coordinates.
                    </span>
                  ) : (
                    <span>
                      📍 <strong>Verification Notice:</strong> We captured your coordinates during Sign Up. If this live device GPS pin reflects your home doorstep, verify on Google Maps and lock it below. If you are away from home, you can revert to your signup pin.
                    </span>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href={hubCoords?.lat && hubCoords?.lng ? `https://www.google.com/maps/search/?api=1&query=${hubCoords.lat},${hubCoords.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hubLocality || 'Tamil Nadu')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: darkMode ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                    border: '1.5px solid rgba(249,115,22,0.4)',
                    color: '#EA580C',
                    padding: '7px 12px',
                    borderRadius: 8,
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                  }}
                >
                  <Compass size={13} />
                  <span>Check on Google Maps ↗</span>
                </a>

                <button
                  type="button"
                  onClick={detectHubLiveLocation}
                  style={{
                    background: 'transparent',
                    border: darkMode ? '1px solid rgba(255,255,255,0.2)' : '1px solid #CBD5E1',
                    color: 'var(--text-heading)',
                    padding: '7px 12px',
                    borderRadius: 8,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <RefreshCw size={12} className={hubGpsStatus === 'locating' ? 'spin' : ''} />
                  <span>Refresh GPS</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPinpointTargetContext('hub');
                    setShowDoorstepPinpointModal(true);
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #F97316, #EA580C)',
                    color: '#FFF',
                    border: 'none',
                    padding: '7px 14px',
                    borderRadius: 8,
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 2px 8px rgba(249,115,22,0.3)',
                  }}
                  title="Open interactive map to drag pin right to your building entrance (Swiggy / Uber style)"
                >
                  <Crosshair size={13} />
                  <span>Adjust Pin on Map (Sub-meter Accuracy)</span>
                </button>

                {!isPermanentGpsVerified && (
                  <button
                    type="button"
                    onClick={handleRevertToSignupGps}
                    style={{
                      background: 'transparent',
                      border: '1px dashed rgba(249,115,22,0.4)',
                      color: '#F97316',
                      padding: '7px 10px',
                      borderRadius: 8,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                    title="Restore original coordinates from registration"
                  >
                    Use Signup Pin
                  </button>
                )}
              </div>

              {!isPermanentGpsVerified && (
                <button
                  type="button"
                  onClick={handleConfirmPermanentGps}
                  style={{
                    background: 'linear-gradient(135deg, #10B981, #059669)',
                    color: '#FFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: 8,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 4px 12px rgba(16,185,129,0.3)',
                  }}
                >
                  <CheckCircle size={14} />
                  <span>Confirm &amp; Save as Permanent Location</span>
                </button>
              )}
            </div>
          </div>

          <div style={{
            background: darkMode ? 'rgba(0,0,0,0.25)' : '#FFFFFF',
            border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            borderRadius: 16,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-heading)', fontWeight: 800, fontSize: '0.88rem' }}>
                <Lock size={15} color="#F97316" />
                <span>Registered Doorstep Address (Fixed from Sign Up - Locked)</span>
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Fixed to prevent delivery route disruptions. To modify your doorstep pickup or school drop-off, submit an address change request below.
              </div>
            </div>

            <FixedAddressField
              darkMode={darkMode}
              label="Door No, Building Floor or Landmark (For Rider Pickup) *"
              value={hubDoor}
            />

            <div className="lm-grid-3-compact">
              <FixedAddressField darkMode={darkMode} label="Area / Locality *" title="Area / Locality / Village" value={hubVillage} />
              <FixedAddressField darkMode={darkMode} label="City / District *" value={hubCity} />
              <FixedAddressField darkMode={darkMode} label="Pincode *" value={hubPincode} isMonoAccent />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', marginTop: 4 }}>
              <button
                type="button"
                onClick={openAddressChangeModal}
                className="btn-saffron card-lift"
                style={{ padding: '11px 20px', fontSize: '0.88rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12 }}
              >
                <Edit3 size={15} />
                <span>Request / Change Address or School Details</span>
              </button>
            </div>
          </div>

          <div style={{
            background: darkMode ? 'rgba(249,115,22,0.06)' : '#FFF7ED',
            border: '1.5px solid rgba(249,115,22,0.25)',
            borderRadius: 14,
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div>
              <span style={{ fontSize: '0.72rem', color: '#EA580C', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 3 }}>
                Calculated Corridor Distance
              </span>
              <span style={{ fontSize: '0.98rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                {corridorKm > 0 ? `🚗 ${corridorKm} km road route to ${parentProfile?.schoolName || 'School'}` : 'Set home pin & school to compute route distance'}
              </span>
              {corridorKm > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <span style={{ fontSize: '0.73rem', color: '#10B981', fontWeight: 800 }}>
                    ⚡ ~{transitMin} mins scooter transit SLA
                  </span>
                  <span style={{ fontSize: '0.73rem', color: isWithinBase ? '#10B981' : '#EA580C', fontWeight: 700 }}>
                    • {isWithinBase
                      ? '0-3.0 km included in base rate (₹0 distance fee)'
                      : `+${(corridorKm - 3.0).toFixed(1)} km extra distance (+₹${Math.round((corridorKm - 3.0) * 8)}/day)`}
                  </span>
                </div>
              )}
            </div>

            {shortestCorridor && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${shortestCorridor.lat},${shortestCorridor.lng}&destination=${targetSchoolCoords.lat},${targetSchoolCoords.lng}&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: darkMode ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                  border: '1.5px solid rgba(249,115,22,0.3)',
                  color: '#EA580C',
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                }}
              >
                <Compass size={14} />
                <span>Verify on Google Maps ↗</span>
              </a>
            )}
          </div>

          <div style={{
            background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
            border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
            borderRadius: 14,
            padding: '14px 18px',
            fontSize: '0.76rem',
            color: 'var(--text-muted)',
            lineHeight: 1.55,
          }}>
            <div style={{ fontWeight: 800, color: '#F97316', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
              <Info size={15} /> Why is this Corridor Distance calculated &amp; verified on Google Maps?
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <li>
                <strong>Transparent Pricing Calculation:</strong> Monthly lunch passes and emergency delivery rates are calculated strictly based on real road driving km from your doorstep to the school campus gate.
              </li>
              <li>
                <strong>Punctual 12:15 PM Lunch Bell Arrival:</strong> Delivery riders collect 8–12 home-cooked tiffins along an optimized neighborhood corridor between 11:15 AM and 11:50 AM. Accurate road distance guarantees the rider arrives before your child&apos;s lunch bell.
              </li>
              <li>
                <strong>Exact Gate Navigation:</strong> Mobile GPS can occasionally drift by 10–30 meters. Checking on Google Maps confirms that the rider&apos;s turn-by-turn navigation pinpoints your exact house gate and not a neighboring street.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
