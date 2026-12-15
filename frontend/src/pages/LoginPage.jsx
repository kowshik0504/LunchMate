import React, { useState, useEffect } from 'react';
import { useAppState } from '../context/AppStateContext';
import { ArrowRight, Sparkles, CheckCircle2, UserCheck } from 'lucide-react';
import { resolveSchoolMeta, calculateHaversineRoadDistance } from '../utils/roadRouting';
import { detectDevicePositionWithAddress } from '../utils/geolocationHelper';
import { buildGoogleMapsPlaceUrl } from '../utils/mapsUrl';
import { PhoneOtpVerifier } from '../components/PhoneOtpVerifier';
import { validateSignupPassword } from '../utils/passwordValidation';
import { cleanIndianPhone, isValidIndianMobile } from '../utils/phoneValidation';
import { isParentProfileEnrolled } from '../utils/enrollmentHelpers';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../config/firebase';
import { GoogleIcon, SLIDES, ROLES } from '../components/auth/authConstants';
import { PasswordFieldsSection } from '../components/auth/PasswordFieldsSection';
import { ParentEnrollmentFields } from '../components/auth/ParentEnrollmentFields';
import { LoginBackdrop, LoginHeaderSection, LoginTrustFooter } from '../components/auth/LoginChrome';
import { SignupTermsSection } from '../components/auth/SignupTermsSection';
import { CircularSpinner } from '../components/ui/Loaders';
import { loginWithPassword, registerAccount } from '../services/authService';
import { isBackendUnavailableError } from '../services/apiClient';
import { syncParentAccountWithDb, buildSubscriptionPatchFromDb } from '../services/paymentService';

function formatDobInput(rawVal, prevVal) {
  const isDeleting = rawVal.length < prevVal.length;
  const digits = rawVal.replace(/\D/g, '').slice(0, 8);
  if (isDeleting) {
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  }
  if (digits.length < 2) return digits;
  if (digits.length === 2) return `${digits}-`;
  if (digits.length < 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  if (digits.length === 4) return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

export const LoginPage = ({ intendedRole: propIntendedRole, onLoginSuccess, onBack }) => {
  const { setActiveRole, intendedRole: contextIntendedRole, closeLogin, showToast, parentProfile, updateParentProfile, submitCustomSchool, loginWithSession } = useAppState();
  const effectiveIntendedRole = propIntendedRole || contextIntendedRole || 'parent';

  const initialRole = ROLES.find((r) => r.id === effectiveIntendedRole) || ROLES[0];
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'signup'
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [otpVerificationToken, setOtpVerificationToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentInitial, setStudentInitial] = useState('');
  const [studentDob, setStudentDob] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [customSection, setCustomSection] = useState('');
  const [schoolDistrict, setSchoolDistrict] = useState('Chennai');
  const [schoolName, setSchoolName] = useState('');
  const [schoolMapsLink, setSchoolMapsLink] = useState('');
  const [schoolCoords, setSchoolCoords] = useState(null);
  const [isCustomSchool, setIsCustomSchool] = useState(false);
  const [lunchTime, setLunchTime] = useState('');
  const [siblingParentPhone, setSiblingParentPhone] = useState('');
  const [driverVehicle, setDriverVehicle] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [signupTermsAccepted, setSignupTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState(null);

  const [gpsStatus, setGpsStatus] = useState('idle');
  const [gpsAccuracy, setGpsAccuracy] = useState(12);
  const [homeCoords, setHomeCoords] = useState({ lat: 13.0827, lng: 80.2707 });
  const [detectedLocality, setDetectedLocality] = useState('');
  const [homeStreet, setHomeStreet] = useState('');
  const [homeVillage, setHomeVillage] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [homePincode, setHomePincode] = useState('');

  const handleDobChange = (e) => {
    setStudentDob(formatDobInput(e.target.value, studentDob));
  };

  const handleDobKeyDown = (e) => {
    if (e.key === 'Backspace' && studentDob.endsWith('-')) {
      e.preventDefault();
      const digits = studentDob.replace(/\D/g, '').slice(0, -1);
      if (digits.length <= 2) setStudentDob(digits);
      else if (digits.length <= 4) setStudentDob(`${digits.slice(0, 2)}-${digits.slice(2)}`);
      else setStudentDob(`${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`);
    }
  };

  const fetchLiveParentGps = () => {
    detectDevicePositionWithAddress({
      onStart: () => setGpsStatus('locating'),
      onPosition: ({ lat, lng, accuracy }) => {
        setHomeCoords({ lat, lng });
        setGpsAccuracy(accuracy);
        setGpsStatus('success');
      },
      onAddress: ({ lat, lng, resolved, street, village, city, postcode }) => {
        setDetectedLocality(resolved || `Live GPS (${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E)`);
        if (village) setHomeVillage(village);
        if (city) setHomeCity(city);
        if (postcode) setHomePincode(postcode);
        if (street && !homeStreet) setHomeStreet(street);
      },
      onError: () => {
        setGpsStatus('fallback');
        setHomeCoords({ lat: 13.0827, lng: 80.2707 });
        setDetectedLocality('Central Chennai / Anna Nagar (Fallback Pin)');
      },
      defaultCity: 'Chennai',
    });
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % SLIDES.length), 5500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const matched = ROLES.find((r) => r.id === effectiveIntendedRole);
    if (matched) {
      setSelectedRole(matched);
      setError('');
    }
    if (
      effectiveIntendedRole === 'parent' &&
      parentProfile?.authProvider === 'google' &&
      !isParentProfileEnrolled(parentProfile)
    ) {
      setAuthMode('signup');
      setPendingGoogleAuth({
        uid: parentProfile.firebaseUid || '',
        email: parentProfile.parentEmail || '',
        displayName: parentProfile.parentName || '',
        photoURL: parentProfile.photoURL || '',
      });
      if (parentProfile.parentName) setName(parentProfile.parentName);
      if (parentProfile.parentPhone) setPhone(cleanIndianPhone(parentProfile.parentPhone));
      if (parentProfile.schoolDistrict) setSchoolDistrict(parentProfile.schoolDistrict);
      if (parentProfile.schoolName) setSchoolName(parentProfile.schoolName);
    }
  }, [effectiveIntendedRole]);

  const handleRoleSelect = (nextRole) => {
    setSelectedRole(nextRole);
    setError('');
    setPendingGoogleAuth(null);
    setPhone('');
    setVerifiedPhone('');
    setOtpVerificationToken('');
    setPassword('');
    setConfirmPassword('');
    setName('');
  };

  const finishAuthRedirect = () => {
    if (onLoginSuccess) onLoginSuccess();
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const rawLogin = String(phone || '').trim();
    const isEmailLogin = rawLogin.includes('@');
    const cleanPhone = isEmailLogin ? '' : cleanIndianPhone(rawLogin);
    if (isEmailLogin) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawLogin)) {
        setError('Please enter a valid email address.');
        return;
      }
    } else if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!password || password.trim().length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    setLoading(true);
    try {
      const authRes = await loginWithPassword({
        ...(isEmailLogin ? { email: rawLogin.toLowerCase() } : { phone: cleanPhone }),
        password: password.trim(),
        role: selectedRole.id,
      });

      const user = authRes?.user || {};
      const resolvedRole = String(user.role || selectedRole.id).toLowerCase();

      if (resolvedRole === 'parent') {
        let baseProfile = {
          parentName: user.name || '',
          parentPhone: user.phone || cleanPhone,
          studentName: user.studentName || '',
          schoolName: user.schoolName || '',
          schoolDistrict: user.schoolDistrict || '',
          lunchTime: user.lunchTime || '12:30 PM',
          distanceKm: Number(user.distanceKm) || 0,
          showOnboardingTour: false,
        };

        const dbPatch = buildSubscriptionPatchFromDb(authRes);
        if (dbPatch) {
          baseProfile = { ...baseProfile, ...dbPatch };
        }

        loginWithSession({
          token: authRes.token,
          user,
          subscription: authRes.subscription,
          profile: baseProfile,
          targetRole: 'parent',
        });

        try {
          const dbRes = await syncParentAccountWithDb(baseProfile);
          if (dbRes && !dbRes.skipped) {
            const freshPatch = buildSubscriptionPatchFromDb(dbRes);
            if (freshPatch) {
              baseProfile = { ...baseProfile, ...freshPatch };
              updateParentProfile(freshPatch);
            }
            if (!window.location.hash) {
              if (freshPatch?.isSubscriptionPaid && freshPatch?.passRemainingDays > 0) {
                window.location.hash = 'orders';
              } else if (dbRes?.pendingCharge) {
                window.location.hash = 'payments';
              } else {
                window.location.hash = 'subscription';
              }
            }
          } else if (!window.location.hash) {
            window.location.hash =
              baseProfile.isSubscriptionPaid && baseProfile.passRemainingDays > 0 ? 'orders' : 'subscription';
          }
        } catch {
          if (!window.location.hash) {
            window.location.hash =
              baseProfile.isSubscriptionPaid && baseProfile.passRemainingDays > 0 ? 'orders' : 'subscription';
          }
        }

        showToast(`Welcome back, ${user.name || 'Parent'}! Signed in successfully.`, 'success');
      } else {
        loginWithSession({
          token: authRes.token,
          user,
          targetRole: resolvedRole,
        });
        showToast(
          `Welcome back to ${selectedRole.portalTitle}! Signed in as ${user.name || selectedRole.label}.`,
          'success'
        );
      }

      finishAuthRedirect();
    } catch (err) {
      if (isBackendUnavailableError(err)) {
        setError('Authentication server is currently unreachable. Please check your connection and try again.');
      } else {
        setError(err?.message || 'Invalid phone number or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError('');
    if (selectedRole.id === 'admin') {
      return setError('Admin accounts cannot self-register. Please use Sign In with provisioned credentials.');
    }

    const cleanPhone = cleanIndianPhone(phone);
    if (!name.trim()) return setError('Please enter your full name.');
    if (!isValidIndianMobile(cleanPhone)) {
      return setError('Please enter a valid 10-digit Indian mobile number (starts with 6–9).');
    }
    if (verifiedPhone !== cleanPhone || !otpVerificationToken) {
      return setError('Please verify your mobile number with OTP before creating an account.');
    }
    if (!signupTermsAccepted) {
      return setError('Please read and accept the LunchMate Terms & Safety Conditions before signing up.');
    }

    let finalPassword = password.trim();
    if (!pendingGoogleAuth) {
      const passwordCheck = validateSignupPassword(password, confirmPassword);
      if (!passwordCheck.valid) return setError(passwordCheck.error);
    } else {
      finalPassword = `GAuth#${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    }

    let newProfile = null;
    if (selectedRole.id === 'parent') {
      const effectiveStudentName = studentName.trim();
      if (!effectiveStudentName) return setError("Please enter your child's first name to complete enrollment.");
      const effectiveInitial = studentInitial.trim() ? studentInitial.trim().toUpperCase() : '';
      const fullStudentName = effectiveInitial ? `${effectiveStudentName} ${effectiveInitial}` : effectiveStudentName;
      const finalGrade = selectedGrade.trim();
      const finalSection =
        selectedSection === 'Other / Custom' ? customSection.trim().toUpperCase() : selectedSection.trim();
      const fullClass = finalGrade && finalSection ? `${finalGrade}-${finalSection}` : finalGrade || finalSection;
      const effectiveSchool = schoolName.trim();
      if (!effectiveSchool) return setError("Please select or enter your child's school before signing up.");

      const effectiveStreet = homeStreet.trim();
      const effectiveVillage = homeVillage.trim() || detectedLocality;
      const effectiveCity = homeCity.trim();
      const effectivePincode = homePincode.trim();
      const formattedAddress = [
        [effectiveStreet, effectiveVillage, effectiveCity].filter(Boolean).join(', '),
        effectivePincode,
      ]
        .filter(Boolean)
        .join(' - ');

      const resolvedSchool = resolveSchoolMeta(effectiveSchool, schoolDistrict);
      const finalSchoolCoords = schoolCoords || (resolvedSchool ? { lat: resolvedSchool.lat, lng: resolvedSchool.lng } : null);
      const calculatedDistance =
        homeCoords?.lat && homeCoords?.lng && finalSchoolCoords?.lat && finalSchoolCoords?.lng
          ? calculateHaversineRoadDistance(
              homeCoords.lat,
              homeCoords.lng,
              finalSchoolCoords.lat,
              finalSchoolCoords.lng
            )
          : 0;
      const finalSchoolMapsLink =
        schoolMapsLink ||
        buildGoogleMapsPlaceUrl(finalSchoolCoords, `${effectiveSchool}, ${schoolDistrict}, Tamil Nadu`);

      newProfile = {
        parentName: name.trim(),
        parentPhone: cleanPhone,
        ...(pendingGoogleAuth
          ? {
              parentEmail: pendingGoogleAuth.email || '',
              photoURL: pendingGoogleAuth.photoURL || '',
              firebaseUid: pendingGoogleAuth.uid || '',
              authProvider: 'google',
            }
          : {}),
        studentName: fullStudentName,
        studentDob: studentDob.trim(),
        studentClass: fullClass,
        schoolName: effectiveSchool,
        schoolCoordinates: finalSchoolCoords,
        schoolMapsLink: finalSchoolMapsLink,
        lunchTime: lunchTime || '12:30 PM',
        subscriptionPlan: null,
        showOnboardingTour: true,
        isFirstTimeParent: true,
        deliveryAddress: formattedAddress,
        addressDetails: {
          doorStreet: effectiveStreet,
          areaVillage: effectiveVillage,
          city: effectiveCity,
          pincode: effectivePincode,
          coordinates: homeCoords,
          accuracy: gpsAccuracy,
          detectedLocality: detectedLocality || effectiveVillage,
          schoolDistrict,
        },
        homeCoordinates: homeCoords,
        schoolDistrict,
        isPermanentGpsVerified: false,
        distanceKm: calculatedDistance,
        walletBalance: 0,
        passRemainingDays: 0,
        rollNo: null,
        receptionGate: 'School Gate / Security Desk',
      };
    }

    setLoading(true);
    try {
      const regRes = await registerAccount({
        name: name.trim(),
        phone: cleanPhone,
        password: finalPassword,
        role: selectedRole.id.toUpperCase(),
        otpVerificationToken,
        ...(newProfile
          ? {
              studentName: newProfile.studentName,
              schoolName: newProfile.schoolName,
              schoolDistrict: newProfile.schoolDistrict,
              lunchTime: newProfile.lunchTime,
              distanceKm: newProfile.distanceKm,
              siblingParentPhone: siblingParentPhone || undefined,
            }
          : {
              vehicleModel: driverVehicle.trim() || undefined,
              licenseNumber: driverLicense.trim() || undefined,
            }),
      });

      // Persist ONLY non-sensitive identity metadata locally (zero plaintext passwords)
      try {
        const existing = JSON.parse(localStorage.getItem('lm-registered-accounts') || '[]');
        const updated = [
          ...existing.filter((u) => cleanIndianPhone(u.phone) !== cleanPhone),
          {
            name: name.trim(),
            phone: cleanPhone,
            role: selectedRole.id,
            mobileVerified: true,
            ...(pendingGoogleAuth
              ? {
                  email: pendingGoogleAuth.email || '',
                  photoURL: pendingGoogleAuth.photoURL || '',
                  firebaseUid: pendingGoogleAuth.uid || '',
                  authProvider: 'google',
                }
              : { authProvider: 'password' }),
          },
        ];
        localStorage.setItem('lm-registered-accounts', JSON.stringify(updated));
      } catch {}

      if (selectedRole.id === 'parent' && newProfile) {
        if (isCustomSchool && typeof submitCustomSchool === 'function') {
          submitCustomSchool({
            name: newProfile.schoolName,
            district: newProfile.schoolDistrict,
            mapsLink: newProfile.schoolMapsLink,
            lat: newProfile.schoolCoordinates?.lat,
            lng: newProfile.schoolCoordinates?.lng,
            parentName: newProfile.parentName,
            studentName: newProfile.studentName,
            studentClass: newProfile.studentClass,
          });
        }
        window.location.hash = 'subscription';
      }

      loginWithSession({
        token: regRes.token,
        user: regRes.user,
        subscription: regRes.subscription,
        profile: newProfile,
        targetRole: selectedRole.id,
      });

      setPendingGoogleAuth(null);
      showToast(
        `Welcome, ${name.trim()}! Enrolled ${studentName ? studentName.trim() : 'for LunchMate'} at ${schoolName || 'our service'}.`,
        'success'
      );
      finishAuthRedirect();
    } catch (err) {
      if (isBackendUnavailableError(err)) {
        setError('Registration server is currently unreachable. Please check your connection and retry.');
      } else {
        setError(err?.message || 'Could not complete registration. Please check your details and retry.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSocialAuth = async () => {
    setError('');
    setSocialLoading('google');
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      setError('Firebase Google Auth is not configured. Add VITE_FIREBASE_* keys to your .env or Vercel environment.');
      setSocialLoading(null);
      return;
    }

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const email = fbUser.email || '';
      const displayName = fbUser.displayName || (email ? email.split('@')[0] : 'Parent');
      const photoURL = fbUser.photoURL || '';
      const uid = fbUser.uid;
      const rawPhone = fbUser.phoneNumber ? cleanIndianPhone(fbUser.phoneNumber) : '';

      let users = [];
      try {
        users = JSON.parse(localStorage.getItem('lm-registered-accounts') || '[]');
      } catch {}

      const matchedAccount = users.find(
        (u) => (email && u.email && u.email.toLowerCase() === email.toLowerCase()) || (u.firebaseUid && u.firebaseUid === uid)
      );

      if (selectedRole.id === 'parent') {
        const baseProfile = matchedAccount?.profile || {};
        const mergedProfile = {
          ...baseProfile,
          parentName: baseProfile.parentName || displayName,
          parentPhone: baseProfile.parentPhone || matchedAccount?.phone || rawPhone,
          parentEmail: email,
          photoURL,
          firebaseUid: uid,
          authProvider: 'google',
        };

        if (!isParentProfileEnrolled(mergedProfile, matchedAccount?.phone || rawPhone)) {
          setPendingGoogleAuth({ uid, email, displayName, photoURL });
          setAuthMode('signup');
          setName(mergedProfile.parentName || displayName);
          if (mergedProfile.parentPhone) setPhone(cleanIndianPhone(mergedProfile.parentPhone));
          if (mergedProfile.schoolDistrict) setSchoolDistrict(mergedProfile.schoolDistrict);
          if (mergedProfile.schoolName) setSchoolName(mergedProfile.schoolName);
          showToast(`Google Verified (${email})! Verify mobile & fill child/school details below to complete enrollment.`, 'info');
          setSocialLoading(null);
          return;
        }

        updateParentProfile(mergedProfile);
        window.location.hash = mergedProfile.subscriptionPlan && mergedProfile.passRemainingDays > 0 ? 'orders' : 'subscription';
      } else {
        const hasValidPhone = isValidIndianMobile(cleanIndianPhone(matchedAccount?.phone || rawPhone));
        if (!matchedAccount || !hasValidPhone) {
          setPendingGoogleAuth({ uid, email, displayName, photoURL });
          setAuthMode('signup');
          setName(displayName);
          if (rawPhone) setPhone(rawPhone);
          showToast(`Google Verified (${email})! Verify your mobile number with OTP to activate ${selectedRole.label} access.`, 'info');
          setSocialLoading(null);
          return;
        }
      }

      setActiveRole(selectedRole.id);
      showToast(`✨ Welcome back, ${displayName} (${email})! Signed in via Google.`, 'success');
      finishAuthRedirect();
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') setError('Google sign-in popup was closed before completing.');
      else if (code === 'auth/operation-not-allowed') setError('Google Sign-In is not enabled yet in Firebase Console (Authentication → Sign-in method → Google).');
      else if (code === 'auth/unauthorized-domain') setError(`Domain "${window.location.hostname}" must be added under Firebase Console → Authentication → Settings → Authorized domains.`);
      else if (code === 'auth/popup-blocked') setError('Popup was blocked by your browser. Please allow popups for this site and try again.');
      else setError(err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleBack = () => {
    if (onBack) onBack();
    else closeLogin();
  };

  const role = selectedRole;

  return (
    <div style={{
      minHeight: '100dvh',
      width: '100%',
      position: 'relative',
      overflowY: 'auto',
      overflowX: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'calc(clamp(12px, 3vw, 28px) + env(safe-area-inset-top, 0px)) clamp(12px, 3vw, 28px) calc(24px + env(safe-area-inset-bottom, 0px))',
      boxSizing: 'border-box',
      fontFamily: 'var(--font-body)',
      background: '#070A12',
    }}>
      <LoginBackdrop currentSlide={currentSlide} roleGlow={role.glow} />

      <div style={{
        position: 'relative',
        zIndex: 20,
        width: '100%',
        maxWidth: authMode === 'signup' ? 'min(94vw, 820px)' : 'min(94vw, 500px)',
        margin: authMode === 'signup' ? '16px auto' : '24px auto',
        background: 'linear-gradient(145deg, rgba(18, 12, 8, 0.84) 0%, rgba(10, 7, 5, 0.90) 100%)',
        backdropFilter: 'blur(16px) saturate(180%)',
        WebkitBackdropFilter: 'blur(16px) saturate(180%)',
        border: '1.5px solid rgba(255, 220, 180, 0.22)',
        borderRadius: 28,
        padding: authMode === 'signup' ? 'clamp(20px, 4vw, 36px)' : 'clamp(20px, 4vw, 34px)',
        boxShadow: '0 32px 90px rgba(0, 0, 0, 0.7), inset 0 1px 1px rgba(255, 255, 255, 0.25), inset 0 -1px 1px rgba(0, 0, 0, 0.4)',
        transition: 'max-width 0.35s cubic-bezier(0.4, 0, 0.2, 1), padding 0.35s ease, margin 0.35s ease',
        '--lm-role-color': role.color,
        '--lm-role-bg': role.bg,
      }}>
        <LoginHeaderSection
          role={role}
          selectedRole={selectedRole}
          authMode={authMode}
          pendingGoogleAuth={pendingGoogleAuth}
          handleBack={handleBack}
          handleRoleSelect={handleRoleSelect}
          onSelectSignIn={() => {
            setAuthMode('signin');
            setPendingGoogleAuth(null);
            setError('');
            setConfirmPassword('');
            setVerifiedPhone('');
            setOtpVerificationToken('');
          }}
          onSelectSignUp={() => {
            setAuthMode('signup');
            setError('');
            setPhone('');
            setVerifiedPhone('');
            setOtpVerificationToken('');
            setPassword('');
            setConfirmPassword('');
          }}
        />

        <form onSubmit={authMode === 'signin' ? handleLogin : handleSignUp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {authMode === 'signup' && pendingGoogleAuth && (
            <div
              data-testid="google-enrollment-banner"
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1.5px solid rgba(16, 185, 129, 0.42)',
                borderRadius: 14,
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                {pendingGoogleAuth.photoURL ? (
                  <img
                    src={pendingGoogleAuth.photoURL}
                    alt={pendingGoogleAuth.displayName || 'Google'}
                    style={{ width: 34, height: 34, borderRadius: '50%', border: '1.5px solid #10B981', flexShrink: 0 }}
                  />
                ) : (
                  <GoogleIcon size={22} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: '#6EE7B7', fontSize: '0.78rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircle2 size={14} /> Google Account Linked — One Step to Enroll
                  </div>
                  <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.74rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pendingGoogleAuth.email || pendingGoogleAuth.displayName} • Verify mobile OTP &amp; add child/school details below.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setPendingGoogleAuth(null); setError(''); }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: 'rgba(255,255,255,0.8)',
                  borderRadius: 8,
                  padding: '4px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Use Password Instead
              </button>
            </div>
          )}

          <div style={{
            display: 'grid',
            gridTemplateColumns: authMode === 'signup' ? 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))' : '1fr',
            gap: 14,
            alignItems: 'start',
          }}>
            {authMode === 'signup' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div className="lm-auth-label-pill">
                    <span className="lm-auth-label-text">
                      {selectedRole.id === 'parent' ? 'Parent Full Name' : 'Full Name'}
                    </span>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <span className="lm-auth-icon-slot">
                      <UserCheck size={16} />
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={selectedRole.id === 'parent' ? 'e.g. Priya Sharma (Parent / Guardian)' : 'e.g. Priya Sharma'}
                      required
                      className="lm-auth-input"
                    />
                  </div>
                </div>

                <PasswordFieldsSection
                  authMode={authMode}
                  pendingGoogleAuth={pendingGoogleAuth}
                  error={error}
                  password={password}
                  setPassword={setPassword}
                  confirmPassword={confirmPassword}
                  setConfirmPassword={setConfirmPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  showConfirmPassword={showConfirmPassword}
                  setShowConfirmPassword={setShowConfirmPassword}
                  showForgotHelp={showForgotHelp}
                  setShowForgotHelp={setShowForgotHelp}
                />
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div className="lm-auth-label-pill">
                  <span className="lm-auth-label-text">
                    {authMode === 'signin' ? 'Registered Mobile / Email' : 'Mobile Number'}
                  </span>
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#EA580C',
                    fontSize: '0.86rem',
                    fontWeight: 900,
                    background: 'rgba(249,115,22,0.22)',
                    border: '1px solid rgba(249,115,22,0.4)',
                    padding: '3px 8px',
                    borderRadius: 6,
                    zIndex: 1,
                  }}>
                    {authMode === 'signin' && /[a-zA-Z@.]/.test(phone) ? 'ID' : '+91'}
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      const rawVal = e.target.value;
                      const nextPhone = authMode === 'signin' && /[a-zA-Z@.]/.test(rawVal)
                        ? rawVal.replace(/\s+/g, '')
                        : cleanIndianPhone(rawVal);
                      setPhone(nextPhone);
                      if (verifiedPhone && nextPhone !== verifiedPhone) {
                        setVerifiedPhone('');
                        setOtpVerificationToken('');
                      }
                    }}
                    placeholder={authMode === 'signin' ? 'Enter 10-digit mobile number or email' : 'Enter 10-digit mobile number'}
                    required
                    className="lm-auth-input"
                    style={{
                      padding: '14px 16px 14px 64px',
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                      borderColor: error ? '#EF4444' : 'rgba(255,255,255,0.18)',
                    }}
                  />
                </div>
                {authMode === 'signup' && (
                  <PhoneOtpVerifier
                    phone={phone}
                    roleColor={role.color}
                    verifiedPhone={verifiedPhone}
                    onVerified={({ phone: vPhone, token }) => {
                      setVerifiedPhone(vPhone);
                      setOtpVerificationToken(token || '');
                      setError('');
                    }}
                    onClearVerified={() => {
                      setVerifiedPhone('');
                      setOtpVerificationToken('');
                    }}
                    showToast={showToast}
                  />
                )}
              </div>

              {authMode === 'signin' && (
                <PasswordFieldsSection
                  authMode={authMode}
                  pendingGoogleAuth={pendingGoogleAuth}
                  error={error}
                  password={password}
                  setPassword={setPassword}
                  confirmPassword={confirmPassword}
                  setConfirmPassword={setConfirmPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  showConfirmPassword={showConfirmPassword}
                  setShowConfirmPassword={setShowConfirmPassword}
                  showForgotHelp={showForgotHelp}
                  setShowForgotHelp={setShowForgotHelp}
                />
              )}
            </div>
          </div>

          {selectedRole.id === 'driver' && authMode === 'signup' && (
            <div style={{
              background: 'rgba(13, 148, 136, 0.08)',
              border: '1.5px solid rgba(13, 148, 136, 0.3)',
              borderRadius: 14,
              padding: 14,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}>
              <div>
                <label className="lm-auth-field-label">Two-Wheeler / Vehicle Model</label>
                <input
                  type="text"
                  value={driverVehicle}
                  onChange={(e) => setDriverVehicle(e.target.value)}
                  placeholder="e.g. Honda Activa 6G (TN-07-XX-1234)"
                  className="lm-auth-compact-input"
                  style={{ padding: '0 12px' }}
                />
              </div>
              <div>
                <label className="lm-auth-field-label">Driving License Number</label>
                <input
                  type="text"
                  value={driverLicense}
                  onChange={(e) => setDriverLicense(e.target.value.toUpperCase())}
                  placeholder="e.g. TN072021004921"
                  className="lm-auth-compact-input"
                  style={{ padding: '0 12px' }}
                />
              </div>
            </div>
          )}

          {selectedRole.id === 'admin' && authMode === 'signup' && (
            <div style={{
              background: 'rgba(217, 119, 6, 0.14)',
              border: '1px solid rgba(217, 119, 6, 0.4)',
              borderRadius: 12,
              padding: '10px 14px',
              color: '#FCD34D',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}>
              Admin accounts are provisioned by LunchMate Security Operations. Switch to Sign In to access the Master Panel.
            </div>
          )}

          {selectedRole.id === 'parent' && authMode === 'signup' && (
            <ParentEnrollmentFields
              studentName={studentName}
              setStudentName={setStudentName}
              studentInitial={studentInitial}
              setStudentInitial={setStudentInitial}
              studentDob={studentDob}
              handleDobChange={handleDobChange}
              handleDobKeyDown={handleDobKeyDown}
              selectedGrade={selectedGrade}
              setSelectedGrade={setSelectedGrade}
              selectedSection={selectedSection}
              setSelectedSection={setSelectedSection}
              customSection={customSection}
              setCustomSection={setCustomSection}
              schoolDistrict={schoolDistrict}
              setSchoolDistrict={setSchoolDistrict}
              schoolName={schoolName}
              setSchoolName={setSchoolName}
              schoolMapsLink={schoolMapsLink}
              setSchoolMapsLink={setSchoolMapsLink}
              setSchoolCoords={setSchoolCoords}
              setIsCustomSchool={setIsCustomSchool}
              lunchTime={lunchTime}
              setLunchTime={setLunchTime}
              gpsStatus={gpsStatus}
              gpsAccuracy={gpsAccuracy}
              homeCoords={homeCoords}
              detectedLocality={detectedLocality}
              fetchLiveParentGps={fetchLiveParentGps}
              homeStreet={homeStreet}
              setHomeStreet={setHomeStreet}
              homeVillage={homeVillage}
              setHomeVillage={setHomeVillage}
              homeCity={homeCity}
              setHomeCity={setHomeCity}
              homePincode={homePincode}
              setHomePincode={setHomePincode}
              siblingParentPhone={siblingParentPhone}
              setSiblingParentPhone={setSiblingParentPhone}
            />
          )}

          {authMode === 'signup' && (
            <SignupTermsSection
              roleId={selectedRole.id}
              accepted={signupTermsAccepted}
              setAccepted={setSignupTermsAccepted}
              showModal={showTermsModal}
              setShowModal={setShowTermsModal}
            />
          )}

          {error && (
            <div role="alert" style={{
              background: 'rgba(239,68,68,0.2)',
              border: '1px solid rgba(239,68,68,0.35)',
              borderRadius: 12,
              padding: '10px 14px',
              color: '#EF4444',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <span>⚠️</span> {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || socialLoading !== null || (selectedRole.id === 'admin' && authMode === 'signup')}
            style={{
              width: '100%',
              background: loading ? 'rgba(255,255,255,0.2)' : role.gradient,
              border: 'none',
              borderRadius: 16,
              padding: '16px',
              color: '#FFFFFF',
              fontSize: '1.02rem',
              fontWeight: 800,
              fontFamily: 'var(--font-ui)',
              cursor: (loading || socialLoading !== null) ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              boxShadow: loading ? 'none' : `0 12px 36px ${role.glow}, inset 0 1px 1px rgba(255,255,255,0.3)`,
              transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
              marginTop: 4,
            }}
          >
            {loading ? (
              <>
                <CircularSpinner size={18} stroke={2.5} color="#FFFFFF" />
                {authMode === 'signin'
                  ? `Signing into ${role.label} Portal...`
                  : (pendingGoogleAuth ? `Completing ${role.label} Enrollment...` : `Creating ${role.label} Account...`)}
              </>
            ) : (
              <>
                {authMode === 'signin'
                  ? `Sign In to ${role.portalTitle}`
                  : (pendingGoogleAuth ? `Complete ${role.label} Enrollment` : `Create ${role.label} Account`)} <ArrowRight size={17} />
              </>
            )}
          </button>

          {!pendingGoogleAuth && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '8px 0 2px' }}>
                <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.14)' }} />
                <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  Or {authMode === 'signin' ? 'Login' : 'Sign Up'} with
                </span>
                <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.14)' }} />
              </div>

              <button
                type="button"
                onClick={handleSocialAuth}
                disabled={socialLoading !== null || loading}
                title={`${authMode === 'signin' ? 'Sign In' : 'Sign Up'} instantly with Google`}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 9,
                  padding: '12px 14px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  borderRadius: 14,
                  cursor: (socialLoading || loading) ? 'wait' : 'pointer',
                  color: '#FEFEFE',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-ui)',
                  transition: 'all 0.2s ease',
                }}
              >
                {socialLoading === 'google' ? (
                  <CircularSpinner size={16} color="#4285F4" trackColor="rgba(66,133,244,0.2)" />
                ) : (
                  <>
                    <GoogleIcon size={18} />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              {import.meta.env.DEV && authMode === 'signin' && (
                <div style={{
                  marginTop: 6,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(13,148,136,0.12)',
                  border: '1px dashed rgba(45,212,191,0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#2DD4BF', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Quick Test Credentials (Pass: test@123)
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const parentRole = ROLES.find((r) => r.id === 'parent');
                        if (parentRole) handleRoleSelect(parentRole);
                        setPhone('parenttest@gmail.com');
                        setPassword('test@123');
                      }}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(249,115,22,0.5)',
                        background: 'rgba(249,115,22,0.16)',
                        color: '#FDBA74',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Parent: parenttest@gmail.com
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const driverRole = ROLES.find((r) => r.id === 'driver');
                        if (driverRole) handleRoleSelect(driverRole);
                        setPhone('drivertest@gmail.com');
                        setPassword('test@123');
                      }}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(13,148,136,0.5)',
                        background: 'rgba(13,148,136,0.16)',
                        color: '#5EEAD4',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Driver: drivertest@gmail.com
                    </button>
                  </div>
                </div>
              )}

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10,
                padding: '6px 12px',
              }}>
                <span style={{ fontSize: '0.74rem' }}>⚡</span>
                <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.72rem', fontWeight: 700 }}>
                  First-time user? 1-Click instant sign up &amp; auto-verification supported!
                </span>
              </div>
            </>
          )}

          <div style={{
            marginTop: 4,
            padding: '12px 16px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            backdropFilter: 'blur(10px)',
          }}>
            <div style={{ textAlign: 'left' }}>
              <div style={{ color: '#FEFEFE', fontSize: '0.84rem', fontWeight: 800 }}>
                {authMode === 'signin' ? 'New user on LunchMate?' : 'Already have an account?'}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.74rem', fontWeight: 600, marginTop: 2 }}>
                {authMode === 'signin' ? 'Create a free account in 30 seconds' : 'Sign in with your phone & password'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
                setError('');
                setConfirmPassword('');
              }}
              style={{
                background: authMode === 'signin' ? role.gradient : 'rgba(255,255,255,0.12)',
                color: authMode === 'signin' ? '#FFFFFF' : '#FEFEFE',
                border: authMode === 'signin' ? 'none' : '1.5px solid rgba(255,255,255,0.22)',
                borderRadius: 12,
                padding: '10px 18px',
                fontSize: '0.84rem',
                fontWeight: 800,
                fontFamily: 'var(--font-ui)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: authMode === 'signin' ? `0 6px 18px ${role.glow}` : '0 2px 6px rgba(0,0,0,0.06)',
                transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {authMode === 'signin' ? (
                <>
                  <Sparkles size={14} /> Sign Up Now
                </>
              ) : (
                <>
                  Sign In <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </form>

        <LoginTrustFooter />
      </div>
    </div>
  );
};

export default LoginPage;
