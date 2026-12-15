import React from 'react';
import { Calendar, RefreshCw } from 'lucide-react';
import { TNSchoolSelector } from '../TNSchoolSelector';
import { GRADE_OPTIONS, SECTION_OPTIONS, LUNCH_TIME_OPTIONS } from './authConstants';

const AddressInputField = ({ label, title, value, onChange, placeholder, inputMode, maxLength, extraStyle }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        color: 'rgba(255,255,255,0.85)',
        fontSize: '0.68rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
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
      inputMode={inputMode}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      maxLength={maxLength}
      required
      className="lm-auth-compact-input"
      style={extraStyle}
    />
  </div>
);

/**
 * Mandatory child, school, lunch timing, and doorstep GPS fields
 * rendered for first-time parent sign-up and Google enrollment completion.
 */
export const ParentEnrollmentFields = ({
  studentName,
  setStudentName,
  studentInitial,
  setStudentInitial,
  studentDob,
  handleDobChange,
  handleDobKeyDown,
  selectedGrade,
  setSelectedGrade,
  selectedSection,
  setSelectedSection,
  customSection,
  setCustomSection,
  schoolDistrict,
  setSchoolDistrict,
  schoolName,
  setSchoolName,
  schoolMapsLink,
  setSchoolMapsLink,
  setSchoolCoords,
  setIsCustomSchool,
  lunchTime,
  setLunchTime,
  gpsStatus,
  gpsAccuracy,
  homeCoords,
  detectedLocality,
  fetchLiveParentGps,
  homeStreet,
  setHomeStreet,
  homeVillage,
  setHomeVillage,
  homeCity,
  setHomeCity,
  homePincode,
  setHomePincode,
  siblingParentPhone = '',
  setSiblingParentPhone,
}) => (
  <div style={{
    background: 'rgba(249, 115, 22, 0.08)',
    border: '1.5px solid rgba(249, 115, 22, 0.28)',
    borderRadius: 16,
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid rgba(249,115,22,0.2)', paddingBottom: 8 }}>
      <span style={{ fontSize: '1.1rem' }}>🎒</span>
      <div>
        <div style={{ color: '#F97316', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Mandatory Child &amp; School Details
        </div>
        <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.72rem' }}>
          Needed once so our driver delivers safely to the right school desk
        </div>
      </div>
    </div>

    <div className="lm-grid-2-weighted-lg">
      <div>
        <label className="lm-auth-field-label">Student First Name *</label>
        <input
          type="text"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          placeholder="e.g. Akash"
          required
          className="lm-auth-compact-input"
          style={{ height: 'auto', borderRadius: 12, padding: '12px 14px', fontSize: '0.92rem' }}
        />
      </div>
      <div>
        <label className="lm-auth-field-label">Initial *</label>
        <input
          type="text"
          value={studentInitial}
          onChange={(e) => setStudentInitial(e.target.value.toUpperCase().slice(0, 4))}
          placeholder="e.g. S."
          maxLength={4}
          required
          className="lm-auth-compact-input"
          style={{ height: 'auto', borderRadius: 12, padding: '12px 14px', fontSize: '0.92rem', fontWeight: 800, textAlign: 'center' }}
        />
      </div>
    </div>

    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
        <label className="lm-auth-field-label" style={{ marginBottom: 0 }}>Date of Birth (DOB) *</label>
        <span style={{ color: '#F97316', fontSize: '0.68rem', fontWeight: 700, fontFamily: 'monospace' }}>
          FORMAT: DD-MM-YYYY
        </span>
      </div>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#F97316', zIndex: 1, display: 'flex', alignItems: 'center' }}>
          <Calendar size={16} />
        </span>
        <input
          type="text"
          inputMode="numeric"
          value={studentDob}
          onChange={handleDobChange}
          onKeyDown={handleDobKeyDown}
          placeholder="DD-MM-YYYY (e.g. 14-08-2011)"
          maxLength={10}
          required
          className="lm-auth-compact-input"
          style={{
            height: 'auto',
            borderRadius: 12,
            padding: '12px 14px 12px 42px',
            fontSize: '0.94rem',
            fontWeight: 800,
            fontFamily: 'monospace',
            letterSpacing: '0.08em',
          }}
        />
      </div>
      <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.68rem', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
        <span>ℹ️</span> Type day and month numbers — hyphens (-) are inserted automatically
      </div>
    </div>

    <div className="lm-grid-2-weighted-md">
      <div>
        <label className="lm-auth-field-label">Grade / Standard *</label>
        <select
          value={selectedGrade}
          onChange={(e) => setSelectedGrade(e.target.value)}
          className="lm-auth-select"
          style={{ color: selectedGrade ? '#FFF' : 'rgba(255,255,255,0.45)', fontWeight: 700 }}
        >
          <option value="" disabled style={{ color: 'rgba(255,255,255,0.45)', background: '#1A120B' }}>
            Select Grade / Standard (e.g. Class 9)
          </option>
          {GRADE_OPTIONS.map((g) => (
            <option key={g} value={g} style={{ color: '#FFF', background: '#1A120B' }}>{g}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="lm-auth-field-label">Section (e.g. B, A1) *</label>
        <select
          value={selectedSection}
          onChange={(e) => setSelectedSection(e.target.value)}
          className="lm-auth-select"
          style={{ color: selectedSection ? '#F97316' : 'rgba(255,255,255,0.45)', fontWeight: 800 }}
        >
          <option value="" disabled style={{ color: 'rgba(255,255,255,0.45)', background: '#1A120B' }}>
            Select Section (e.g. Sec B, A1)
          </option>
          {SECTION_OPTIONS.map((sec) => (
            <option key={sec} value={sec} style={{ color: '#FFF', background: '#1A120B' }}>
              {sec === 'Other / Custom' ? '✏️ Other / Custom' : `Sec ${sec}`}
            </option>
          ))}
        </select>
      </div>
    </div>

    {selectedSection === 'Other / Custom' && (
      <div>
        <label className="lm-auth-field-label" style={{ color: '#F97316' }}>
          Type Your Custom Section Name *
        </label>
        <input
          type="text"
          value={customSection}
          onChange={(e) => setCustomSection(e.target.value.toUpperCase())}
          placeholder="e.g. C3, Rose, Diamond"
          required
          style={{
            width: '100%',
            background: 'rgba(249,115,22,0.1)',
            border: '1.5px solid rgba(249,115,22,0.4)',
            borderRadius: 12,
            padding: '11px 14px',
            color: '#FFF',
            fontSize: '0.9rem',
            fontWeight: 800,
            outline: 'none',
          }}
        />
      </div>
    )}

    <TNSchoolSelector
      selectedDistrict={schoolDistrict}
      onDistrictChange={setSchoolDistrict}
      selectedSchool={schoolName}
      selectedSchoolMapsLink={schoolMapsLink}
      onSchoolChange={(name, coords, mapsLink, isCustom) => {
        setSchoolName(name);
        if (coords) setSchoolCoords(coords);
        if (mapsLink) setSchoolMapsLink(mapsLink);
        if (typeof setIsCustomSchool === 'function') setIsCustomSchool(Boolean(isCustom));
      }}
      darkMode={true}
      showNote={true}
    />

    <div>
      <label className="lm-auth-field-label">Lunch Bell Time *</label>
      <select
        value={lunchTime}
        onChange={(e) => setLunchTime(e.target.value)}
        className="lm-auth-select"
        style={{ height: 42, padding: '0 12px', color: lunchTime ? '#F97316' : 'rgba(255,255,255,0.45)', fontWeight: 800 }}
      >
        <option value="" disabled style={{ color: 'rgba(255,255,255,0.45)', background: '#1A120B' }}>
          Select Lunch Bell Time (e.g. 12:30 PM)
        </option>
        {LUNCH_TIME_OPTIONS.map((slot) => (
          <option key={slot} value={slot} style={{ color: '#FFF', background: '#1A120B' }}>{slot}</option>
        ))}
      </select>
    </div>

    <div style={{
      background: 'rgba(255, 255, 255, 0.04)',
      border: '1.5px solid rgba(249, 115, 22, 0.35)',
      borderRadius: 14,
      padding: '14px',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            background: gpsStatus === 'locating' ? '#F59E0B' : (gpsStatus === 'success' ? '#10B981' : '#94A3B8'),
            boxShadow: gpsStatus === 'locating' ? '0 0 8px #F59E0B' : (gpsStatus === 'success' ? '0 0 8px #10B981' : 'none'),
            display: 'inline-block',
            animation: gpsStatus === 'locating' ? 'pulse 1s infinite' : 'none',
          }} />
          <span style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: '#FFF', letterSpacing: '0.04em' }}>
            {gpsStatus === 'locating'
              ? '🛰️ Acquiring Real-Time Satellite GPS...'
              : (gpsStatus === 'success' ? '🟢 Live Device GPS Position Acquired' : '📍 Live Device GPS Position')}
          </span>
        </div>
        <span style={{
          fontSize: '0.68rem',
          fontWeight: 800,
          color: gpsStatus === 'success' ? '#10B981' : '#F97316',
          background: gpsStatus === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(249,115,22,0.15)',
          padding: '2px 7px',
          borderRadius: 6,
        }}>
          {gpsStatus === 'success' ? `Accuracy ±${gpsAccuracy}m` : 'GPS Ready'}
        </span>
      </div>

      <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
          <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.5)', fontWeight: 800, textTransform: 'uppercase' }}>
            Detected Coordinates:
          </span>
          <span style={{ fontSize: '0.74rem', color: '#F97316', fontWeight: 800, fontFamily: 'monospace' }}>
            {homeCoords.lat.toFixed(4)}° N, {homeCoords.lng.toFixed(4)}° E
          </span>
        </div>
        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#FFF' }}>
          📍 {detectedLocality || 'Click "Fetch My GPS" or type doorstep address below'}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8 }}>
        <button
          type="button"
          onClick={fetchLiveParentGps}
          style={{
            background: 'linear-gradient(135deg, #F97316, #EA580C)',
            color: '#FFF',
            border: 'none',
            padding: '7px 13px',
            borderRadius: 8,
            fontSize: '0.74rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            boxShadow: '0 3px 10px rgba(249,115,22,0.3)',
          }}
        >
          <RefreshCw size={12} className={gpsStatus === 'locating' ? 'spin' : ''} />
          <span>Fetch / Refresh My GPS</span>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
        <div>
          <label className="lm-auth-field-label" style={{ fontSize: '0.7rem', letterSpacing: '0.05em', marginBottom: 6 }}>
            Door No, Building Floor or Landmark (For Rider Pickup) *
          </label>
          <input
            type="text"
            value={homeStreet}
            onChange={(e) => setHomeStreet(e.target.value)}
            placeholder="e.g. No. 14, 2nd Cross Street, Orchid Villa"
            required
            className="lm-auth-compact-input"
            style={{ padding: '0 12px', fontSize: '0.88rem' }}
          />
        </div>

        <div className="lm-grid-3-compact">
          <AddressInputField
            label="Area / Locality *"
            title="Area / Locality / Village"
            value={homeVillage}
            onChange={(e) => setHomeVillage(e.target.value)}
            placeholder="e.g. Anna Nagar East, Velachery, Tambaram"
          />
          <AddressInputField
            label="City *"
            value={homeCity}
            onChange={(e) => setHomeCity(e.target.value)}
            placeholder="e.g. Chennai, Coimbatore, Chengalpattu"
          />
          <AddressInputField
            label="Pincode *"
            inputMode="numeric"
            value={homePincode}
            onChange={(e) => setHomePincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="e.g. 600102"
            maxLength={6}
            extraStyle={{ color: '#F97316', fontWeight: 800, fontFamily: 'monospace', letterSpacing: '0.05em' }}
          />
        </div>
      </div>
    </div>

    {typeof setSiblingParentPhone === 'function' && (
      <div style={{
        background: 'rgba(13, 148, 136, 0.10)',
        border: '1.5px solid rgba(13, 148, 136, 0.35)',
        borderRadius: 12,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}>
        <label style={{ color: '#2DD4BF', fontSize: '0.73rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Same-Family / Same-School Sibling Mobile (Optional)
        </label>
        <input
          type="tel"
          value={siblingParentPhone}
          onChange={(e) => setSiblingParentPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="Child 1 registered 10-digit mobile (request same Main Driver & Floater)"
          className="lm-auth-compact-input"
        />
        <span style={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.7rem' }}>
          If Child 1 is already at this exact school, we automatically notify your Child 1&apos;s Main Driver &amp; Floater so both siblings can share the same riders.
        </span>
      </div>
    )}

    <div style={{
      background: 'rgba(239, 68, 68, 0.14)',
      border: '1.5px solid rgba(239, 68, 68, 0.38)',
      borderRadius: 12,
      padding: '11px 14px',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
    }}>
      <span style={{ fontSize: '1.15rem', marginTop: 1, flexShrink: 0 }}>⚠️</span>
      <div>
        <div style={{ color: '#EF4444', fontSize: '0.74rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Important Disclaimer: Fixed Identity Record
        </div>
        <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.72rem', lineHeight: 1.45, marginTop: 3 }}>
          Student Name, Initial, and Date of Birth (DOB) are permanent identity records used for gate security and child verification. <strong>Please double-check spelling and date — these CANNOT be changed again after registration.</strong>
        </div>
      </div>
    </div>
  </div>
);
