import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  GRADE_OPTIONS,
  SECTION_OPTIONS,
  getSchoolCoordinates,
  calculateHaversineRoadDistance,
} from './parentConstants';
import { useAppState } from '../../context/AppStateContext';
import { syncParentAccountWithDb } from '../../services/paymentService';

/**
 * Portaled modal for updating a child's grade, section, school transfer destination,
 * or lunch bell timing while recalculating route distance and wallet rollover credit.
 */
export const ParentSchoolEditModal = ({
  isOpen,
  onClose,
  darkMode,
  parentProfile,
  editSchoolForm,
  setEditSchoolForm,
  updateParentProfile,
  setSelectedDistance,
  setHistoryLogs,
  showToast,
}) => {
  const { acceptTerms } = useAppState() || {};
  const [schoolTermsAccepted, setSchoolTermsAccepted] = useState(false);

  useEffect(() => {
    if (isOpen) setSchoolTermsAccepted(false);
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!schoolTermsAccepted) {
      if (showToast) showToast('Please accept the School Transfer & Corridor Recalculation Terms first.', 'error');
      return;
    }
    if (typeof acceptTerms === 'function') acceptTerms('schoolEdit');

    const finalSec = editSchoolForm.studentSection === 'Other / Custom'
      ? (editSchoolForm.customSection.trim().toUpperCase() || 'A')
      : editSchoolForm.studentSection;
    const finalClass = `${editSchoolForm.studentGrade}-${finalSec}`;
    const newSchool = editSchoolForm.schoolName.trim() || parentProfile?.schoolName || '';
    const isSchoolChanged = newSchool.toLowerCase() !== (parentProfile?.schoolName || '').trim().toLowerCase();

    const schoolDistrict = parentProfile?.schoolDistrict || (newSchool.toLowerCase().includes('chengal') ? 'Chengalpattu' : 'Chennai');
    const resolvedSchoolCoords = getSchoolCoordinates(newSchool, schoolDistrict);
    const newSchoolCoords = isSchoolChanged
      ? (resolvedSchoolCoords || null)
      : (resolvedSchoolCoords || parentProfile?.schoolCoordinates || null);
    const newSchoolMapsLink = newSchoolCoords?.mapsLink ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${newSchool}, ${schoolDistrict}, Tamil Nadu`)}`;

    const homeCoords = parentProfile?.homeCoordinates || parentProfile?.addressDetails?.coordinates || null;
    const newDist = (homeCoords?.lat && homeCoords?.lng && newSchoolCoords?.lat && newSchoolCoords?.lng)
      ? calculateHaversineRoadDistance(homeCoords.lat, homeCoords.lng, newSchoolCoords.lat, newSchoolCoords.lng)
      : (parentProfile?.distanceKm || 0);
    const oldDist = parentProfile?.distanceKm || 0;
    const remainingDays = parentProfile?.passRemainingDays || 0;

    const dailyDiff = Math.max(0, oldDist - 3.0) * 8 - Math.max(0, newDist - 3.0) * 8;
    const walletCredit = remainingDays > 0 && dailyDiff > 0 ? Math.round(dailyDiff * remainingDays) : 0;
    const updatedWallet = (parentProfile?.walletBalance || 0) + walletCredit;

    const profilePatch = {
      studentClass: finalClass,
      schoolName: newSchool,
      schoolDistrict,
      schoolCoordinates: newSchoolCoords,
      schoolMapsLink: newSchoolMapsLink,
      lunchTime: editSchoolForm.lunchTime || parentProfile?.lunchTime,
      distanceKm: newDist,
      walletBalance: updatedWallet,
    };
    updateParentProfile(profilePatch);
    syncParentAccountWithDb({ ...parentProfile, ...profilePatch }).catch(() => {});
    setSelectedDistance(newDist);

    if (walletCredit > 0) {
      const logEntry = {
        date: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
        id: `SCH-TRF-${Date.now().toString().slice(-4)}`,
        driver: `School Corridor Transfer (${newSchool})`,
        time: 'Immediate',
        status: `Wallet Credited (+₹${walletCredit}.00)`,
        amount: `School changed to ${newSchool} (${newDist}km). ₹${walletCredit} credited to wallet for ${remainingDays} remaining days. Auto-deducts on next renewal.`,
      };
      setHistoryLogs((prev) => [logEntry, ...prev]);
      showToast(`🏫 Transferred to ${newSchool}! Route recalculated (${newDist} km). ₹${walletCredit} credited to wallet.`, 'success');
    } else {
      showToast('Child & School details updated successfully!', 'success');
    }
    onClose();
  };

  return createPortal(
    <div
      onClick={onClose}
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
        padding: '40px 16px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-glow-card"
        style={{ maxWidth: 560, position: 'relative' }}
      >
        <div
          className="modal-inner-content no-scrollbar"
          style={{
            background: darkMode ? '#1A120B' : '#FFFFFF',
            borderRadius: 26,
            padding: '28px 32px',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.4rem' }}>🏫</span>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', margin: 0, color: 'var(--text-heading)' }}>
                  School Transfer / Update Class
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, marginTop: 2 }}>
                  Update child details when moving grades or transferring schools
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="card-lift"
              style={{
                background: '#DC2626',
                border: 'none',
                color: '#FFFFFF',
                borderRadius: 99,
                padding: '7px 16px',
                fontSize: '0.82rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
                boxShadow: '0 3px 10px rgba(220, 38, 38, 0.35)',
              }}
              title="Close this window (Esc)"
            >
              <X size={16} strokeWidth={2.8} />
              <span>Close (Esc)</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              background: darkMode ? 'rgba(255, 255, 255, 0.05)' : '#F8FAFC',
              border: darkMode ? '1.5px solid rgba(255, 255, 255, 0.12)' : '1.5px solid #E2E8F0',
              borderRadius: 14,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#059669',
                  fontSize: '1rem',
                }}>
                  🎓
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Student Identity &amp; DOB (Permanent)
                  </div>
                  <div style={{ color: 'var(--text-heading)', fontSize: '0.98rem', fontWeight: 900 }}>
                    {parentProfile?.studentName || 'Not Enrolled'} • <span style={{ color: '#F97316', fontSize: '0.84rem', fontWeight: 800 }}>DOB: {parentProfile?.studentDob || 'Not Provided'}</span>
                  </div>
                </div>
              </div>

              <span style={{
                background: 'rgba(16, 185, 129, 0.15)',
                color: '#059669',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                fontSize: '0.68rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: 6,
                letterSpacing: '0.04em',
              }}>
                🔒 FIXED ID
              </span>
            </div>

            <div className="lm-grid-2-weighted-md">
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Grade / Standard *
                </label>
                <select
                  className="field-input"
                  value={editSchoolForm.studentGrade}
                  onChange={(e) => setEditSchoolForm({ ...editSchoolForm, studentGrade: e.target.value })}
                  style={{ width: '100%', cursor: 'pointer', fontWeight: 700 }}
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Section (e.g. B, A1) *
                </label>
                <select
                  className="field-input"
                  value={editSchoolForm.studentSection}
                  onChange={(e) => setEditSchoolForm({ ...editSchoolForm, studentSection: e.target.value })}
                  style={{ width: '100%', cursor: 'pointer', fontWeight: 800, color: '#F97316' }}
                >
                  {SECTION_OPTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec === 'Other / Custom' ? '✏️ Other / Custom' : `Sec ${sec}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {editSchoolForm.studentSection === 'Other / Custom' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#F97316', textTransform: 'uppercase', marginBottom: 6 }}>
                  Type Custom Section Name *
                </label>
                <input
                  type="text"
                  className="field-input"
                  value={editSchoolForm.customSection}
                  onChange={(e) => setEditSchoolForm({ ...editSchoolForm, customSection: e.target.value.toUpperCase() })}
                  placeholder="e.g. C3, Rose, Diamond"
                  required
                  style={{ width: '100%' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                New School Destination Name *
              </label>
              <input
                type="text"
                className="field-input"
                value={editSchoolForm.schoolName}
                onChange={(e) => setEditSchoolForm({ ...editSchoolForm, schoolName: e.target.value })}
                required
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                Target Lunch Bell Time *
              </label>
              <select
                className="field-input"
                value={editSchoolForm.lunchTime}
                onChange={(e) => setEditSchoolForm({ ...editSchoolForm, lunchTime: e.target.value })}
                style={{ width: '100%', cursor: 'pointer', fontWeight: 700 }}
              >
                {['12:00 PM', '12:15 PM', '12:30 PM', '12:45 PM', '1:00 PM'].map((slot) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>

            <label style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: darkMode ? 'rgba(249,115,22,0.08)' : '#FFF7ED',
              border: `1px solid ${schoolTermsAccepted ? 'rgba(16,185,129,0.45)' : 'rgba(249,115,22,0.35)'}`,
              cursor: 'pointer',
              fontSize: '0.75rem',
              lineHeight: 1.4,
              color: darkMode ? '#E2E8F0' : '#334155',
            }}>
              <input
                type="checkbox"
                checked={schoolTermsAccepted}
                onChange={(e) => setSchoolTermsAccepted(e.target.checked)}
                required
                style={{ marginTop: 2, accentColor: '#F97316', cursor: 'pointer' }}
              />
              <span>
                I confirm the updated school gate, class &amp; lunch bell details are accurate and agree to LunchMate&apos;s <strong>1-way morning corridor recalculation &amp; Terms</strong>.
              </span>
            </label>

            <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
              <button type="button" onClick={onClose} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>
                Cancel
              </button>
              <button type="submit" disabled={!schoolTermsAccepted} className="btn-primary" style={{ flex: 1, justifyContent: 'center', opacity: schoolTermsAccepted ? 1 : 0.6 }}>
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};
