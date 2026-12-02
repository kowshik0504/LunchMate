import React from 'react';
import { createPortal } from 'react-dom';
import { Edit3, X, Home, School, RefreshCw, Crosshair, CheckCircle } from 'lucide-react';
import { TNSchoolSelector } from '../TNSchoolSelector';
import { lookupTnSchoolCoordinates, getDistrictResidentialHub } from '../../data/tnSchoolsData';
import { calculateHaversineRoadDistance } from './parentConstants';

const HomeAddressInput = ({ darkMode, label, value, onChange, placeholder, inputMode, maxLength, extraStyle }) => (
  <div>
    <label style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4, height: 18, whiteSpace: 'nowrap' }}>
      {label}
    </label>
    <input
      type="text"
      inputMode={inputMode}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      maxLength={maxLength}
      required
      style={{
        width: '100%',
        height: 42,
        boxSizing: 'border-box',
        background: darkMode ? 'rgba(255,255,255,0.06)' : '#FFF',
        border: darkMode ? '1.5px solid rgba(255,255,255,0.18)' : '1.5px solid #CBD5E1',
        borderRadius: 10,
        padding: '0 10px',
        color: darkMode ? '#FFF' : '#0F172A',
        fontSize: '0.86rem',
        fontWeight: 700,
        outline: 'none',
        ...extraStyle,
      }}
    />
  </div>
);

/**
 * Portaled modal for requesting a home pickup address change, school transfer, or both,
 * with live GPS detection and dynamic road corridor recalculation.
 */
export const ParentAddressChangeModal = ({
  isOpen,
  onClose,
  darkMode,
  parentProfile,
  handleSaveAddressChange,
  changeScope,
  setChangeScope,
  changeReason,
  setChangeReason,
  changeReasonNotes,
  setChangeReasonNotes,
  detectNewHomeLiveLocation,
  newGpsStatus,
  setPinpointTargetContext,
  setShowDoorstepPinpointModal,
  newCoords,
  newDoor,
  setNewDoor,
  newVillage,
  setNewVillage,
  newCity,
  setNewCity,
  newPincode,
  setNewPincode,
  newSchoolDistrict,
  setNewSchoolDistrict,
  newSchoolName,
  setNewSchoolName,
  newSchoolMapsLink,
  setNewSchoolMapsLink,
  setNewSchoolCoords,
  hubCoords,
}) => {
  if (!isOpen || typeof document === 'undefined') return null;

  const previewTargetSchool = (changeScope === 'school' || changeScope === 'both') ? newSchoolName : (parentProfile?.schoolName || '');
  const schoolCoords = previewTargetSchool ? lookupTnSchoolCoordinates(previewTargetSchool, newSchoolDistrict) : null;
  let previewOrigin = (changeScope === 'home' || changeScope === 'both') ? newCoords : hubCoords;
  if (changeScope === 'school' && previewOrigin?.lat && schoolCoords?.lat) {
    const rawCheck = calculateHaversineRoadDistance(previewOrigin.lat, previewOrigin.lng, schoolCoords.lat, schoolCoords.lng);
    if (rawCheck > 5.0) {
      previewOrigin = getDistrictResidentialHub(newSchoolDistrict, schoolCoords).coordinates;
    }
  }
  const calcKm = (previewOrigin?.lat && previewOrigin?.lng && schoolCoords?.lat && schoolCoords?.lng)
    ? calculateHaversineRoadDistance(previewOrigin.lat, previewOrigin.lng, schoolCoords.lat, schoolCoords.lng)
    : 0;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999999,
        background: 'rgba(0, 0, 0, 0.82)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        overflowY: 'auto',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: darkMode ? '#141724' : '#FFFFFF',
          border: darkMode ? '1.5px solid rgba(249,115,22,0.4)' : '1.5px solid #E2E8F0',
          borderRadius: 24,
          maxWidth: 620,
          width: '100%',
          padding: 'clamp(18px, 3.5vw, 28px)',
          boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          maxHeight: '90dvh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(249,115,22,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F97316' }}>
              <Edit3 size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                Request Change of Address &amp; School
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Update doorstep pickup location, school delivery destination, or both.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 6, borderRadius: 8 }}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSaveAddressChange} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 8 }}>
              What would you like to update? *
            </label>
            <div className="lm-grid-3-equal">
              {[
                { id: 'home', label: 'Home Only', Icon: Home },
                { id: 'school', label: 'School Only', Icon: School },
                { id: 'both', label: 'Both Home & School', Icon: RefreshCw },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChangeScope(id)}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 12,
                    border: changeScope === id ? '2px solid #F97316' : (darkMode ? '1px solid rgba(255,255,255,0.1)' : '1px solid #CBD5E1'),
                    background: changeScope === id ? 'rgba(249,115,22,0.12)' : (darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC'),
                    color: changeScope === id ? '#F97316' : 'var(--text-heading)',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 6 }}>
              Reason for Change of Address *
            </label>
            <div className="lm-grid-2-weighted-reason">
              <select
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                style={{
                  height: 42,
                  background: darkMode ? '#1A120B' : '#FFF',
                  border: darkMode ? '1.5px solid rgba(255,255,255,0.18)' : '1.5px solid #CBD5E1',
                  borderRadius: 10,
                  padding: '0 10px',
                  color: darkMode ? '#FFF' : '#0F172A',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  outline: 'none',
                }}
              >
                <option value="relocation">Relocation / House Shifting</option>
                <option value="school_transfer">Child School Transfer</option>
                <option value="temporary_stay">Temporary Residence</option>
                <option value="correction">Correction of Initial Address</option>
                <option value="other">Other Reason</option>
              </select>

              <input
                type="text"
                value={changeReasonNotes}
                onChange={(e) => setChangeReasonNotes(e.target.value)}
                placeholder="Provide details (e.g. Shifted flat to T. Nagar)"
                required
                style={{
                  height: 42,
                  boxSizing: 'border-box',
                  background: darkMode ? 'rgba(255,255,255,0.06)' : '#FFF',
                  border: darkMode ? '1.5px solid rgba(255,255,255,0.18)' : '1.5px solid #CBD5E1',
                  borderRadius: 10,
                  padding: '0 12px',
                  color: darkMode ? '#FFF' : '#0F172A',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {(changeScope === 'home' || changeScope === 'both') && (
            <div style={{
              background: darkMode ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              borderRadius: 14,
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#F97316', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Home size={15} /> New Home Doorstep Pickup Location
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={detectNewHomeLiveLocation}
                    style={{
                      background: 'linear-gradient(135deg, #F97316, #EA580C)',
                      color: '#FFF',
                      border: 'none',
                      padding: '5px 10px',
                      borderRadius: 6,
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <RefreshCw size={11} className={newGpsStatus === 'locating' ? 'spin' : ''} />
                    <span>Fetch GPS at New Home</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPinpointTargetContext('modal');
                      setShowDoorstepPinpointModal(true);
                    }}
                    style={{
                      background: darkMode ? '#1E293B' : '#FFFFFF',
                      border: '1px solid #F97316',
                      color: '#F97316',
                      padding: '5px 10px',
                      borderRadius: 6,
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Crosshair size={11} />
                    <span>Pinpoint on Map</span>
                  </button>
                  {newCoords?.lat && newCoords?.lng && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${newCoords.lat},${newCoords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#F97316', fontSize: '0.7rem', fontWeight: 800, textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: 3 }}
                    >
                      Verify Pin on Map ↗
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', marginBottom: 4 }}>
                  New Door No, Building Floor or Landmark *
                </label>
                <input
                  type="text"
                  value={newDoor}
                  onChange={(e) => setNewDoor(e.target.value)}
                  placeholder="e.g. No. 42, 3rd Main Road, Sai Residency"
                  required
                  style={{
                    width: '100%',
                    height: 42,
                    boxSizing: 'border-box',
                    background: darkMode ? 'rgba(255,255,255,0.06)' : '#FFF',
                    border: darkMode ? '1.5px solid rgba(255,255,255,0.18)' : '1.5px solid #CBD5E1',
                    borderRadius: 10,
                    padding: '0 12px',
                    color: darkMode ? '#FFF' : '#0F172A',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    outline: 'none',
                  }}
                />
              </div>

              <div className="lm-grid-3-compact">
                <HomeAddressInput darkMode={darkMode} label="Area / Locality *" value={newVillage} onChange={(e) => setNewVillage(e.target.value)} placeholder="e.g. T. Nagar" />
                <HomeAddressInput darkMode={darkMode} label="City / District *" value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="Chennai" />
                <HomeAddressInput
                  darkMode={darkMode}
                  label="Pincode *"
                  inputMode="numeric"
                  value={newPincode}
                  onChange={(e) => setNewPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="600017"
                  maxLength={6}
                  extraStyle={{ color: '#F97316', fontFamily: 'monospace', fontWeight: 800 }}
                />
              </div>
            </div>
          )}

          {(changeScope === 'school' || changeScope === 'both') && (
            <div style={{
              background: darkMode ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
              border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
              borderRadius: 14,
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 900, color: '#F97316', display: 'flex', alignItems: 'center', gap: 6 }}>
                <School size={15} /> New School Delivery Destination
              </span>
              <TNSchoolSelector
                selectedDistrict={newSchoolDistrict}
                onDistrictChange={setNewSchoolDistrict}
                selectedSchool={newSchoolName}
                selectedSchoolMapsLink={newSchoolMapsLink}
                onSchoolChange={(name, coords, mapsLink) => {
                  setNewSchoolName(name);
                  if (coords) setNewSchoolCoords(coords);
                  if (mapsLink) setNewSchoolMapsLink(mapsLink);
                }}
                darkMode={darkMode}
                showNote={true}
              />
            </div>
          )}

          <div style={{
            background: 'rgba(249,115,22,0.08)',
            border: '1.5px solid rgba(249,115,22,0.3)',
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 6,
          }}>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#EA580C', fontWeight: 800, textTransform: 'uppercase', display: 'block' }}>
                New Route Distance Preview
              </span>
              <span style={{ fontSize: '0.94rem', fontWeight: 900, color: 'var(--text-heading)' }}>
                🚗 {calcKm} km road route to {previewTargetSchool}
              </span>
            </div>
            <span style={{ fontSize: '0.72rem', color: '#10B981', fontWeight: 800, background: 'rgba(16,185,129,0.12)', padding: '3px 8px', borderRadius: 6 }}>
              ✓ Corridor Recalculated
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: darkMode ? '1px solid rgba(255,255,255,0.2)' : '1px solid #CBD5E1',
                background: 'transparent',
                color: 'var(--text-heading)',
                fontSize: '0.86rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-saffron card-lift"
              style={{ padding: '10px 20px', borderRadius: 10, fontSize: '0.88rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <CheckCircle size={15} />
              <span>Save &amp; Update Address Everywhere</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
