import React, { useState } from 'react';
import { Zap, ShieldCheck, Lock, MapPin, RefreshCw, Crosshair, Wallet } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

const LockedFieldBox = ({ darkMode, label, badge, value, rightTag, rightTagColor = 'var(--text-muted)', valueColor }) => (
  <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
        {label}
      </label>
      <span style={{ fontSize: '0.7rem', color: '#10B981', fontWeight: 700 }}>{badge}</span>
    </div>
    <div style={{
      background: darkMode ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)',
      border: darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #CBD5E1',
      borderRadius: 14,
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      color: valueColor || (darkMode ? '#FFF' : '#0F172A'),
      fontWeight: 800,
      fontSize: '0.96rem',
    }}>
      <span>{value}</span>
      {rightTag && <span style={{ fontSize: '0.74rem', color: rightTagColor, fontWeight: 700 }}>{rightTag}</span>}
    </div>
  </div>
);

/**
 * Instant one-off Emergency Lunch Request booking form with locked child/school identity
 * and flexible Home / Live GPS origin pickup + 85/15 escrow fare transparency.
 */
export const ParentEmergencyTab = ({
  darkMode,
  parentProfile,
  handleEmergencySubmit,
  addressType,
  setAddressType,
  setEmergencyPickupAddress,
  setEmergencyDistance,
  detectLiveLocation,
  gpsStatus,
  gpsAccuracy,
  liveCoords,
  detectedLocationName,
  setPinpointTargetContext,
  setShowDoorstepPinpointModal,
  setTestLivePin,
  customBuildingNote,
  handleCustomBuildingChange,
  emergencyDistance,
  targetSchoolCoords,
  extraEmergencyKm,
  emergencyDistanceSurcharge,
  emergencyTotalPrice,
  emergencyRiderPayout,
  emergencyPlatformPayout,
}) => {
  const { acceptTerms } = useAppState() || {};
  const [emergencyTermsAccepted, setEmergencyTermsAccepted] = useState(false);

  const onFormSubmit = (e) => {
    if (!emergencyTermsAccepted) {
      e.preventDefault();
      return;
    }
    if (typeof acceptTerms === 'function') acceptTerms('emergency');
    handleEmergencySubmit(e);
  };

  return (
  <div className="card reveal-scale" style={{
    padding: '36px 40px',
    maxWidth: 720,
    margin: '0 auto',
    border: darkMode ? '1.5px solid rgba(249,115,22,0.35)' : '1.5px solid rgba(249,115,22,0.25)',
    background: darkMode
      ? 'linear-gradient(145deg, rgba(26,18,11,0.95) 0%, rgba(12,15,26,0.95) 100%)'
      : 'linear-gradient(145deg, #FFFFFF 0%, #FFF7ED 100%)',
    boxShadow: darkMode ? '0 20px 60px rgba(0,0,0,0.6)' : '0 20px 50px rgba(249,115,22,0.1)',
    borderRadius: 28,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{
          background: 'linear-gradient(135deg, #F97316, #EA580C)',
          color: '#FFF',
          width: 52,
          height: 52,
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(249,115,22,0.35)',
        }}>
          <Zap size={28} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.65rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)', margin: 0, fontWeight: 800 }}>
            Instant Emergency Booking
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
            Priority 2-min solo rider dispatch for unexpected schedules &amp; forgotten tiffins.
          </p>
        </div>
      </div>

      <span style={{
        background: 'rgba(249,115,22,0.15)',
        color: '#F97316',
        border: '1px solid rgba(249,115,22,0.35)',
        fontSize: '0.72rem',
        fontWeight: 800,
        padding: '6px 14px',
        borderRadius: 99,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
      }}>
        <Zap size={13} /> 1:1 Solo Rapid Rider
      </span>
    </div>

    <div style={{
      background: darkMode ? 'rgba(16,185,129,0.1)' : '#ECFDF5',
      border: '1.5px solid rgba(16,185,129,0.3)',
      borderRadius: 16,
      padding: '14px 18px',
      marginBottom: 24,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
    }}>
      <ShieldCheck size={22} color="#059669" style={{ flexShrink: 0 }} />
      <div style={{ fontSize: '0.82rem', color: darkMode ? '#D1FAE5' : '#065F46', lineHeight: 1.45 }}>
        <strong style={{ display: 'block', color: '#059669', marginBottom: 2 }}>
          🔒 Mandatory Profile Lock Active for Student Safety:
        </strong>
        The student identity, destination school gate, and classroom lunch bell are permanently locked to your verified profile. Only the lunchbox pickup origin can be changed.
      </div>
    </div>

    <form onSubmit={onFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{
        background: darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
        borderRadius: 20,
        padding: '20px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0', paddingBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
            <Lock size={14} color="#10B981" /> Destination Details (Locked for Student Security)
          </div>
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10B981', background: 'rgba(16,185,129,0.12)', padding: '2px 8px', borderRadius: 6 }}>
            🔒 VERIFIED &amp; FIXED
          </span>
        </div>

        <LockedFieldBox
          darkMode={darkMode}
          label="Student Name (Recipient) *"
          badge="🔒 Fixed Identity"
          value={parentProfile?.studentName || 'Student'}
          rightTag={`DOB: ${parentProfile?.studentDob || 'Not specified'}`}
        />

        <LockedFieldBox
          darkMode={darkMode}
          label="School / College Destination *"
          badge="🔒 Destination Locked"
          value={parentProfile?.schoolName || 'School Not Set'}
          rightTag="School Gate Drop"
          rightTagColor="#F97316"
        />

        <div className="lm-grid-2-compact">
          <LockedFieldBox
            darkMode={darkMode}
            label="Class / Dept *"
            badge="🔒 Fixed"
            value={parentProfile?.studentClass || 'Not Set'}
          />
          <LockedFieldBox
            darkMode={darkMode}
            label="Delivery Bell Time *"
            badge="🔒 Scheduled"
            value={parentProfile?.lunchTime || '12:30 PM'}
            valueColor="#F97316"
          />
        </div>
      </div>

      <div style={{
        background: darkMode ? 'rgba(249,115,22,0.06)' : '#FFFBF7',
        border: '1.5px solid rgba(249,115,22,0.35)',
        borderRadius: 20,
        padding: '22px',
        boxShadow: darkMode ? '0 8px 24px rgba(249,115,22,0.08)' : '0 4px 16px rgba(249,115,22,0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={18} color="#F97316" />
              <label style={{ fontSize: '0.92rem', color: darkMode ? '#FFF' : '#1A120B', fontWeight: 800 }}>
                Emergency Pickup Location *
              </label>
            </div>
            <span style={{ background: 'linear-gradient(135deg, #F97316, #EA580C)', color: '#FFF', fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 6, letterSpacing: '0.04em' }}>
              ✏️ CHANGEABLE IN EMERGENCY
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Where is the tiffin right now? In an emergency, our rider can pick up from your home, workplace, or anywhere in the city.
          </p>
        </div>

        <div className="lm-grid-2-compact">
          <button
            type="button"
            onClick={() => {
              setAddressType('home');
              setEmergencyPickupAddress(parentProfile?.deliveryAddress || '');
              setEmergencyDistance(parentProfile?.distanceKm || 0);
            }}
            style={{
              background: addressType === 'home' ? (darkMode ? 'rgba(249,115,22,0.2)' : '#FFEAD5') : (darkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9'),
              border: addressType === 'home' ? '2px solid #F97316' : (darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #CBD5E1'),
              color: addressType === 'home' ? '#F97316' : 'var(--text-heading)',
              borderRadius: 14,
              padding: '13px 16px',
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontSize: '1.25rem' }}>🏠</span>
            <span>Home Address</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAddressType('custom');
              detectLiveLocation();
            }}
            style={{
              background: addressType === 'custom' ? (darkMode ? 'rgba(249,115,22,0.2)' : '#FFEAD5') : (darkMode ? 'rgba(255,255,255,0.05)' : '#F1F5F9'),
              border: addressType === 'custom' ? '2px solid #F97316' : (darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #CBD5E1'),
              color: addressType === 'custom' ? '#F97316' : 'var(--text-heading)',
              borderRadius: 14,
              padding: '13px 16px',
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontSize: '1.25rem' }}>📍</span>
            <span>Live GPS Location</span>
          </button>
        </div>

        {addressType === 'home' ? (
          <div style={{
            background: darkMode ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.9)',
            border: darkMode ? '1px solid rgba(255,255,255,0.12)' : '1px solid #CBD5E1',
            borderRadius: 14,
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 2 }}>
                Registered Home Pickup Location
              </div>
              <div style={{ fontSize: '0.98rem', fontWeight: 800, color: darkMode ? '#FFF' : '#0F172A' }}>
                {parentProfile?.deliveryAddress || 'No home address registered — please add in Parent Details'}
              </div>
            </div>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: parentProfile?.deliveryAddress ? '#10B981' : '#F59E0B', background: parentProfile?.deliveryAddress ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.12)', padding: '4px 10px', borderRadius: 8 }}>
              {parentProfile?.deliveryAddress ? `✓ Home Pin (${parentProfile?.distanceKm || 0} km)` : 'Address Required'}
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: darkMode ? 'rgba(0,0,0,0.45)' : '#FFFFFF', border: '1.5px solid rgba(249,115,22,0.4)', borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: gpsStatus === 'locating' ? '#F59E0B' : '#10B981',
                    boxShadow: gpsStatus === 'locating' ? '0 0 10px #F59E0B' : '0 0 10px #10B981',
                    display: 'inline-block',
                    animation: gpsStatus === 'locating' ? 'pulse 1s infinite' : 'none',
                  }} />
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-heading)', letterSpacing: '0.05em' }}>
                    {gpsStatus === 'locating' ? '🛰️ Acquiring Real-Time Satellite GPS...' : '🟢 Live Device GPS Position Acquired'}
                  </span>
                </div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#10B981', background: 'rgba(16,185,129,0.12)', padding: '2px 8px', borderRadius: 6 }}>
                  Accuracy ±{gpsAccuracy}m
                </span>
              </div>

              <div style={{ background: darkMode ? 'rgba(255,255,255,0.04)' : '#F8FAFC', borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                    Detected Coordinates:
                  </span>
                  <span style={{ fontSize: '0.78rem', color: '#F97316', fontWeight: 800, fontFamily: 'monospace' }}>
                    {liveCoords?.lat && liveCoords?.lng ? `${liveCoords.lat.toFixed(4)}° N, ${liveCoords.lng.toFixed(4)}° E` : 'Not Acquired'}
                  </span>
                </div>
                <div style={{ fontSize: '0.94rem', fontWeight: 800, color: darkMode ? '#FEFEFE' : '#0F172A' }}>
                  📍 {detectedLocationName || 'Detecting current street location...'}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={detectLiveLocation}
                  style={{
                    background: 'linear-gradient(135deg, #F97316, #EA580C)',
                    color: '#FFF',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: 10,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 4px 12px rgba(249,115,22,0.25)',
                  }}
                >
                  <RefreshCw size={13} className={gpsStatus === 'locating' ? 'spin' : ''} />
                  <span>Fetch / Refresh My GPS</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPinpointTargetContext('emergency');
                    setShowDoorstepPinpointModal(true);
                  }}
                  style={{
                    background: darkMode ? '#1E293B' : '#FFFFFF',
                    border: '1.5px solid #F97316',
                    color: '#F97316',
                    padding: '8px 14px',
                    borderRadius: 10,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Crosshair size={13} />
                  <span>Pinpoint on Map</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Quick Pin:</span>
                  {[
                    [13.0418, 80.2341, 'T. Nagar (Pondy Bazaar)', 'T. Nagar (3.8 km)'],
                    [13.0067, 80.2025, 'Olympia Tech Park, Guindy', 'Guindy (8.5 km)'],
                    [12.9345, 80.2312, 'RMZ Millenia, OMR Expressway', 'OMR (14.5 km)'],
                  ].map(([lat, lng, fullLabel, shortLabel]) => (
                    <button
                      key={shortLabel}
                      type="button"
                      onClick={() => setTestLivePin(lat, lng, fullLabel)}
                      style={{
                        background: darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                        border: '1px solid rgba(249,115,22,0.3)',
                        color: 'var(--text-heading)',
                        padding: '4px 8px',
                        borderRadius: 6,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>
                Door No, Building Floor or Landmark (For Rider Pickup)
              </label>
              <input
                type="text"
                className="field-input"
                value={customBuildingNote}
                onChange={(e) => handleCustomBuildingChange(e.target.value)}
                placeholder="e.g. 4th Floor, Regus Office, Tower 2 near Main Gate..."
                style={{
                  width: '100%',
                  background: darkMode ? 'rgba(0,0,0,0.45)' : '#FFFFFF',
                  border: '1.5px solid rgba(249,115,22,0.4)',
                  borderRadius: 12,
                  padding: '12px 16px',
                  color: darkMode ? '#FFF' : '#0F172A',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  outline: 'none',
                }}
              />
            </div>
          </div>
        )}

        <div style={{
          background: darkMode ? 'rgba(0,0,0,0.4)' : '#FFFFFF',
          border: darkMode ? '1.5px solid rgba(249,115,22,0.3)' : '1.5px solid #FED7AA',
          borderRadius: 16,
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: '#F97316', letterSpacing: '0.06em' }}>
              🚗 Live Route Distance to School Gate
            </div>
            <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#F97316' }}>
              {emergencyDistance} km
            </span>
          </div>

          <div style={{ fontSize: '0.84rem', color: darkMode ? '#E2E8F0' : '#1E293B', fontWeight: 700, lineHeight: 1.5 }}>
            📍 <strong>From (Live Pickup):</strong> {addressType === 'home' ? (parentProfile?.deliveryAddress || 'No Home Address Set') : (detectedLocationName || 'Live GPS Coordinates')}
            {addressType === 'custom' && liveCoords?.lat && liveCoords?.lng && <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}> ({liveCoords.lat.toFixed(4)}°, {liveCoords.lng.toFixed(4)}°)</span>}
            <br />
            🏫 <strong>To Destination:</strong> {parentProfile?.schoolName || targetSchoolCoords?.name || 'School Not Set'}
            {targetSchoolCoords?.lat && targetSchoolCoords?.lng && <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}> ({targetSchoolCoords.lat.toFixed(4)}°, {targetSchoolCoords.lng.toFixed(4)}°)</span>}
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
            padding: '8px 12px',
            borderRadius: 10,
            fontSize: '0.78rem',
            color: '#EA580C',
            fontWeight: 700,
          }}>
            <span>⏱️ Estimated Solo Rider Transit SLA:</span>
            <strong style={{ fontSize: '0.86rem' }}>~{Math.round(emergencyDistance * 3.5 + 4)} minutes</strong>
          </div>
        </div>
      </div>

      <div style={{
        background: darkMode ? 'rgba(0,0,0,0.35)' : '#FFFFFF',
        border: '1.5px solid rgba(249,115,22,0.3)',
        borderRadius: 20,
        padding: '22px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0', paddingBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={18} color="#F97316" />
            <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#F97316' }}>
              Live Distance Fare &amp; Cost Split
            </span>
          </div>
          <span style={{ fontSize: '0.74rem', color: '#10B981', fontWeight: 700, background: 'rgba(16,185,129,0.12)', padding: '3px 10px', borderRadius: 8 }}>
            🛡️ 100% Escrow Protected
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
            1. Delivery Fare Calculation (Based on {emergencyDistance} km Live Route)
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>Base Solo Dispatch (0.0 to 3.0 km):</span>
            <span style={{ fontWeight: 800, color: 'var(--text-heading)' }}>₹65.00</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>
              Distance Charge ({extraEmergencyKm > 0 ? `+${extraEmergencyKm.toFixed(1)} km @ ₹10/km` : 'Within 3.0 km base radius'}):
            </span>
            <span style={{ fontWeight: 800, color: emergencyDistanceSurcharge > 0 ? '#F97316' : '#10B981' }}>
              {emergencyDistanceSurcharge > 0 ? `+₹${emergencyDistanceSurcharge}.00` : '₹0.00 (Included in Base)'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1.5px dashed rgba(249,115,22,0.3)', paddingTop: 10, marginTop: 2 }}>
            <span style={{ fontSize: '1.02rem', fontWeight: 900, color: 'var(--text-heading)' }}>Total Amount to Pay:</span>
            <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#F97316', fontFamily: 'var(--font-display)' }}>
              ₹{emergencyTotalPrice}
            </span>
          </div>
        </div>

        <div style={{
          background: darkMode ? 'rgba(255,255,255,0.03)' : '#FFFBF7',
          border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #FED7AA',
          borderRadius: 16,
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#EA580C', letterSpacing: '0.05em' }}>
              2. Transparent Payout Split Distribution
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>No Hidden Deductions</span>
          </div>

          <div className="lm-grid-2-compact">
            <div style={{ background: darkMode ? 'rgba(249,115,22,0.1)' : '#FFF7ED', border: '1.5px solid rgba(249,115,22,0.35)', borderRadius: 14, padding: '12px 14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#F97316' }}>🛵 Solo Rider (85%)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 900, color: '#F97316' }}>₹{emergencyRiderPayout}</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                Paid directly to the assigned solo standby rider upon school gate lunchbox delivery.
              </div>
            </div>

            <div style={{ background: darkMode ? 'rgba(16,185,129,0.08)' : '#ECFDF5', border: '1.5px solid rgba(16,185,129,0.35)', borderRadius: 14, padding: '12px 14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#059669' }}>🛡️ Escrow &amp; Tech (15%)</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 900, color: '#059669' }}>₹{emergencyPlatformPayout}</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                Live 3-sec GPS telemetry, School OTP 2FA, Zero-Hunger Canteen backup &amp; ₹5k tiffin insurance.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', height: 8, borderRadius: 6, overflow: 'hidden', gap: 2 }}>
            <div style={{ flex: 85, background: 'linear-gradient(90deg, #F97316, #EA580C)' }} title="85% Rider Payout" />
            <div style={{ flex: 15, background: 'linear-gradient(90deg, #10B981, #059669)' }} title="15% Platform & Escrow" />
          </div>
        </div>
      </div>

      <label style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '12px 14px',
        borderRadius: 14,
        background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
        border: `1.5px solid ${emergencyTermsAccepted ? 'rgba(16,185,129,0.45)' : 'rgba(249,115,22,0.35)'}`,
        cursor: 'pointer',
        fontSize: '0.78rem',
        lineHeight: 1.45,
        color: darkMode ? '#E2E8F0' : '#334155',
      }}>
        <input
          type="checkbox"
          checked={emergencyTermsAccepted}
          onChange={(e) => setEmergencyTermsAccepted(e.target.checked)}
          required
          style={{ marginTop: 2, accentColor: '#F97316', cursor: 'pointer' }}
        />
        <span>
          I accept the <strong>LunchMate Emergency Dispatch Terms &amp; Conditions</strong>: 1-way tiffin delivery to locked school gate, Double OTP verification at pickup &amp; gate, and Gate-OTP-verified 85%/15% escrow payout split.
        </span>
      </label>

      <button
        type="submit"
        disabled={!emergencyTermsAccepted}
        className="btn-saffron card-lift"
        style={{ marginTop: 6, justifyContent: 'center', padding: '17px', fontSize: '1.05rem', fontWeight: 900, borderRadius: 16, boxShadow: '0 12px 32px rgba(249,115,22,0.35)', opacity: emergencyTermsAccepted ? 1 : 0.6, cursor: emergencyTermsAccepted ? 'pointer' : 'not-allowed' }}
      >
        ⚡ Pay ₹{emergencyTotalPrice} Securely (LunchMate Escrow)
      </button>
    </form>
  </div>
  );
};
