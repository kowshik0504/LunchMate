import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, Marker } from 'react-leaflet';
import L from 'leaflet';
import {
  Phone, CheckCircle, Navigation, Clock, ShieldCheck, MapPin, X,
  ExternalLink, Key, Sliders, AlertTriangle
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import rider3dImg from '../assets/delivery_rider_3d.png';
import { generateDynamicRoadCorridor, haversineMeters, calculateBearing } from '../utils/roadRouting';

const homeIcon = L.divIcon({
  className: 'custom-icon',
  html: `<div style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #F97316, #D97706); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 16px rgba(249,115,22,0.8); color: white; font-size: 14px; border: 2px solid white;">🏠</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const schoolIcon = L.divIcon({
  className: 'custom-icon',
  html: `<div style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #0D9488, #0F766E); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 16px rgba(13,148,136,0.8); color: white; font-size: 14px; border: 2px solid white;">🏫</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const getBikeIcon = (driverName) => L.divIcon({
  className: 'custom-icon',
  html: `<div style="position: relative; display: flex; flex-direction: column; align-items: center; margin-top: -28px;">
          <div style="position: absolute; top: 12px; width: 44px; height: 44px; border-radius: 50%; background: rgba(249,115,22,0.25); animation: ping 1.8s infinite;"></div>
          <div style="width: 60px; height: 60px; filter: drop-shadow(0 6px 14px rgba(0,0,0,0.5)); display: flex; align-items: center; justify-content: center;">
            <img src="${rider3dImg}" alt="Rider" style="width: 58px; height: 58px; object-fit: contain;" />
          </div>
          <div style="margin-top: -4px; background: rgba(11, 17, 32, 0.95); backdrop-filter: blur(8px); border: 1.5px solid #F97316; border-radius: 12px; padding: 2px 10px; color: #FFF; font-size: 0.68rem; font-weight: 800; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,0.5);">${driverName || 'Verified Rider'}</div>
         </div>`,
  iconSize: [70, 70],
  iconAnchor: [35, 35],
});

export const DriverActiveRide = ({ order, onBack }) => {
  const {
    verifyPickupOtp,
    verifyDeliveryOtp,
    showToast,
    darkMode,
    updateOrderStatus,
    updateDriverLocation,
  } = useAppState() || {};

  const STATUS = ORDER_STATUSES;
  const currentStatus = normalizeOrderStatus(order?.status || STATUS.ASSIGNED);

  const [timeLeft, setTimeLeft] = useState(600);
  const [pickupOtpInput, setPickupOtpInput] = useState('');
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [isGpsSharing, setIsGpsSharing] = useState(false);
  const [showSimSandbox, setShowSimSandbox] = useState(false);
  const [simProgress, setSimProgress] = useState(0);
  const watchIdRef = useRef(null);
  const gateNotifiedRef = useRef(false);

  const isWaitingForFood = currentStatus === STATUS.ASSIGNED || currentStatus === STATUS.FOOD_READY;
  const isHeadingToPickup = currentStatus === STATUS.DRIVER_EN_ROUTE_HOME;
  const isAtPickup = currentStatus === STATUS.AT_DOORSTEP;
  const isHeadingToSchool = currentStatus === STATUS.PICKED_UP;
  const isAtSchool = currentStatus === STATUS.AT_SCHOOL_GATE;

  const homeCoords = order?.homeCoordinates?.lat && order?.homeCoordinates?.lng
    ? [Number(order.homeCoordinates.lat), Number(order.homeCoordinates.lng)]
    : [13.0838, 80.2100];
  const schoolCoords = order?.schoolCoordinates?.lat && order?.schoolCoordinates?.lng
    ? [Number(order.schoolCoordinates.lat), Number(order.schoolCoordinates.lng)]
    : [13.0524, 80.2542];

  const dynamicCorridor = generateDynamicRoadCorridor(
    homeCoords[0],
    homeCoords[1],
    schoolCoords[0],
    schoolCoords[1]
  ).coords;

  const approachRoute = [
    [homeCoords[0] - 0.005, homeCoords[1] - 0.005],
    [homeCoords[0] - 0.0025, homeCoords[1] - 0.002],
    homeCoords,
  ];
  const currentRoute = (isWaitingForFood || isHeadingToPickup || isAtPickup) ? approachRoute : dynamicCorridor;
  const mapBounds = L.latLngBounds(currentRoute);

  const driverPosition = order?.driverCoords?.lat && order?.driverCoords?.lng
    ? [Number(order.driverCoords.lat), Number(order.driverCoords.lng)]
    : (isAtPickup ? homeCoords : isAtSchool ? schoolCoords : currentRoute[0]);

  useEffect(() => {
    if (!isAtPickup || timeLeft <= 0) return undefined;
    const timer = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(timer);
  }, [isAtPickup, timeLeft]);

  // Real browser geolocation watch while active
  useEffect(() => {
    if (!isGpsSharing || typeof navigator === 'undefined' || !navigator.geolocation) {
      return undefined;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const speedKmh = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 24;
        const bearing = calculateBearing(driverPosition[0], driverPosition[1], lat, lng);

        if (typeof updateDriverLocation === 'function') {
          updateDriverLocation(order.id, { lat, lng, bearing, speedKmh });
        }

        if (isHeadingToSchool && !gateNotifiedRef.current) {
          const distToGate = haversineMeters([lat, lng], schoolCoords);
          if (distToGate <= 100) {
            gateNotifiedRef.current = true;
            updateOrderStatus(order.id, STATUS.AT_SCHOOL_GATE);
            showToast('Within 100m of School Gate! Parent notified for Gate OTP handshake.', 'success');
          }
        }
      },
      () => {
        setIsGpsSharing(false);
        showToast('Device GPS unavailable. You can mark arrival manually or use the Testing Sandbox.', 'info');
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 8000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [isGpsSharing, order.id, isHeadingToSchool]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleStartEnRouteToHome = () => {
    updateOrderStatus(order.id, STATUS.DRIVER_EN_ROUTE_HOME);
    if (typeof updateDriverLocation === 'function') {
      updateDriverLocation(order.id, { lat: approachRoute[0][0], lng: approachRoute[0][1], bearing: 45, speedKmh: 24 });
    }
    setIsGpsSharing(true);
    showToast('Navigating to Parent doorstep! Live GPS sync started.', 'info');
  };

  const handleArriveAtDoorstep = () => {
    if (typeof updateDriverLocation === 'function') {
      updateDriverLocation(order.id, { lat: homeCoords[0], lng: homeCoords[1], bearing: 0, speedKmh: 0 });
    }
    updateOrderStatus(order.id, STATUS.AT_DOORSTEP);
    showToast('Arrived at Doorstep! Arrival bell activated on Parent Portal.', 'success');
  };

  const handlePickupOtpSubmit = (e) => {
    e.preventDefault();
    if (verifyPickupOtp && verifyPickupOtp(order.id, pickupOtpInput.trim())) {
      setPickupOtpInput('');
      setSimProgress(0);
      gateNotifiedRef.current = false;
      if (typeof updateDriverLocation === 'function') {
        updateDriverLocation(order.id, { lat: homeCoords[0], lng: homeCoords[1], bearing: 90, speedKmh: 22 });
      }
    }
  };

  const handleArriveAtSchoolGate = () => {
    gateNotifiedRef.current = true;
    if (typeof updateDriverLocation === 'function') {
      updateDriverLocation(order.id, { lat: schoolCoords[0], lng: schoolCoords[1], bearing: 0, speedKmh: 0 });
    }
    updateOrderStatus(order.id, STATUS.AT_SCHOOL_GATE);
    showToast('Arrived within 100m of School Gate! Gate notification sent to Parent.', 'success');
  };

  const handleDeliveryOtpSubmit = (e) => {
    e.preventDefault();
    if (verifyDeliveryOtp && verifyDeliveryOtp(order.id, deliveryOtpInput.trim())) {
      setDeliveryOtpInput('');
      setIsGpsSharing(false);
      if (onBack) onBack();
    }
  };

  const handleSimulateAdvanceCorridor = () => {
    const nextPct = Math.min(100, simProgress + 34);
    setSimProgress(nextPct);
    const idx = Math.min(dynamicCorridor.length - 1, Math.floor((nextPct / 100) * (dynamicCorridor.length - 1)));
    const pt = dynamicCorridor[idx];
    const nextPt = dynamicCorridor[Math.min(dynamicCorridor.length - 1, idx + 1)] || pt;
    const brg = calculateBearing(pt[0], pt[1], nextPt[0], nextPt[1]);

    if (typeof updateDriverLocation === 'function') {
      updateDriverLocation(order.id, { lat: pt[0], lng: pt[1], bearing: brg, speedKmh: nextPct >= 100 ? 0 : 28 });
    }
    if (nextPct >= 95 || haversineMeters(pt, schoolCoords) <= 100) {
      handleArriveAtSchoolGate();
    }
  };

  const handleSimulateOffRoute = () => {
    const base = driverPosition || homeCoords;
    const deviated = [Number((base[0] + 0.007).toFixed(6)), Number((base[1] + 0.007).toFixed(6))];
    if (typeof updateDriverLocation === 'function') {
      updateDriverLocation(order.id, { lat: deviated[0], lng: deviated[1], bearing: 120, speedKmh: 24 });
    }
    showToast('Simulated off-route GPS ping (>400m from corridor) synced to Parent map.', 'warning');
  };

  const cleanParentPhone = (order?.parentPhone || '').replace(/\s+/g, '');
  const gateContactPhone = (order?.gatePhone || order?.schoolPhone || order?.parentPhone || '').replace(/\s+/g, '');

  return (
    <div className="lm-active-ride-shell">
      <div className="lm-active-ride-map">
        <MapContainer bounds={mapBounds} boundsOptions={{ padding: [80, 80] }} zoomControl={false} style={{ width: '100%', height: '100%', background: darkMode ? '#070B14' : '#f8f9fa' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url={darkMode
              ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
              : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
            }
          />
          <Polyline positions={currentRoute} color="#F97316" weight={6} opacity={0.85} />
          <Marker position={currentRoute[currentRoute.length - 1]} icon={(isWaitingForFood || isHeadingToPickup || isAtPickup) ? homeIcon : schoolIcon} />
          <Marker position={driverPosition} icon={getBikeIcon(order?.driverName)} />
        </MapContainer>

        <div className="lm-active-ride-pill" style={{
          position: 'absolute',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
          background: 'rgba(10,18,36,0.95)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.1)',
          padding: '10px 18px',
          borderRadius: 99,
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          whiteSpace: 'nowrap',
          fontSize: '0.8rem',
        }}>
          <Navigation size={16} color="#10B981" style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 600, letterSpacing: '0.05em' }}>
            {isWaitingForFood ? 'READY TO HEAD TO PICKUP' :
              isHeadingToPickup ? 'EN ROUTE TO HOME PICKUP' :
                isAtPickup ? 'AT DOORSTEP (BELL ACTIVE)' :
                  isHeadingToSchool ? 'EN ROUTE TO SCHOOL GATE' : 'ARRIVED AT SCHOOL GATE (<100m)'}
          </span>
        </div>
      </div>

      <div className="lm-active-ride-panel" style={{ background: darkMode ? '#0a0a0a' : '#fff' }}>
        <div style={{ padding: 'clamp(14px, 3vw, 24px) clamp(16px, 3vw, 30px)', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', marginBottom: 4 }}>
              ACTIVE RIDE • {currentStatus}
            </div>
            <div style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-heading)' }}>{order.id}</div>
          </div>
          <button type="button" onClick={onBack} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 6 }}>
            <X size={24} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 3vw, 26px)' }}>
          {order?.offRouteAlert?.isOffRoute && (
            <div style={{
              marginBottom: 16,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'rgba(239,68,68,0.14)',
              border: '1.5px solid #EF4444',
              color: '#EF4444',
              fontSize: '0.82rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <AlertTriangle size={16} />
              <span>Off-Route Alert: {order.offRouteAlert.deviationMeters || 450}m outside Home → School corridor!</span>
            </div>
          )}

          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', gap: 14, marginBottom: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(249,115,22,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F97316', flexShrink: 0 }}>
                {(isWaitingForFood || isHeadingToPickup || isAtPickup) ? <MapPin /> : <ShieldCheck />}
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 600 }}>
                  {(isWaitingForFood || isHeadingToPickup || isAtPickup) ? 'PICKUP ADDRESS' : 'DROP ADDRESS'}
                </div>
                <div style={{ color: 'var(--text-heading)', fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>
                  {(isWaitingForFood || isHeadingToPickup || isAtPickup) ? order.pickupAddress : (order.deliveryAddress || `${order.schoolName} (${order.classDept || ''})`)}
                </div>
                {(isHeadingToSchool || isAtSchool) && (
                  <div style={{ marginTop: 6 }}>
                    <a
                      href={order.schoolMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((order.schoolName || 'School') + ', Tamil Nadu')}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: '#0D9488', fontWeight: 700, textDecoration: 'none' }}
                    >
                      <ExternalLink size={12} /> Open School Navigation in Google Maps ↗
                    </a>
                  </div>
                )}
              </div>
            </div>

            {isWaitingForFood && (
              <button type="button" onClick={handleStartEnRouteToHome} className="btn-teal" style={{ width: '100%', justifyContent: 'center', padding: '15px', fontSize: '1rem' }}>
                <Navigation size={18} /> Start Navigation to Doorstep
              </button>
            )}

            {isHeadingToPickup && (
              <button type="button" onClick={handleArriveAtDoorstep} className="btn-saffron" style={{ width: '100%', justifyContent: 'center', padding: '15px', fontSize: '1rem' }}>
                <MapPin size={18} /> Arrived at Doorstep (Ring Parent Bell)
              </button>
            )}

            {isHeadingToSchool && (
              <button type="button" onClick={handleArriveAtSchoolGate} className="btn-teal" style={{ width: '100%', justifyContent: 'center', padding: '15px', fontSize: '1rem' }}>
                <MapPin size={18} /> Mark Arrived at School Gate (&lt;100m)
              </button>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '0 0 24px' }} />

          {isAtPickup && (
            <div className="reveal-up" style={{ background: 'rgba(249,115,22,0.05)', borderRadius: 20, padding: 20, border: '1px solid rgba(249,115,22,0.2)', marginBottom: 20 }}>
              <h3 style={{ color: '#EA580C', fontSize: '1.15rem', fontFamily: 'var(--font-display)', marginBottom: 14 }}>
                Doorstep Arrival Bell Active
              </h3>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, background: 'var(--bg-card)', padding: '10px 14px', borderRadius: 12 }}>
                <Clock color="#EA580C" />
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>WAITING TIMER</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#EA580C', fontFamily: 'var(--font-display)' }}>{formatTime(timeLeft)}</div>
                </div>
              </div>

              {cleanParentPhone ? (
                <a href={`tel:${cleanParentPhone}`} className="btn-outline" style={{ width: '100%', justifyContent: 'center', marginBottom: 16, background: 'var(--bg-card)', textDecoration: 'none' }}>
                  <Phone size={17} /> Call Parent ({order.parentPhone})
                </a>
              ) : (
                <button type="button" disabled className="btn-outline" style={{ width: '100%', justifyContent: 'center', marginBottom: 16, opacity: 0.6 }}>
                  <Phone size={17} /> Parent Phone Unavailable
                </button>
              )}

              <form onSubmit={handlePickupOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Key size={15} color="#EA580C" /> Enter Parent&apos;s 4-Digit Pickup OTP
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4-Digit Pickup OTP"
                    value={pickupOtpInput}
                    onChange={(e) => setPickupOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="field-input"
                    style={{ flex: 1, letterSpacing: '3px', fontWeight: 800 }}
                  />
                  <button type="submit" className="btn-saffron" style={{ padding: '10px 16px' }}>
                    Verify Pickup
                  </button>
                </div>
              </form>
            </div>
          )}

          {isAtSchool && (
            <div className="reveal-up" style={{ background: 'rgba(13,148,136,0.06)', borderRadius: 20, padding: 20, border: '1px solid rgba(13,148,136,0.25)', marginBottom: 20 }}>
              <h3 style={{ color: '#0F766E', fontSize: '1.15rem', fontFamily: 'var(--font-display)', marginBottom: 14 }}>
                Arrived at School Gate (&lt;100m)
              </h3>

              {gateContactPhone ? (
                <a href={`tel:${gateContactPhone}`} className="btn-outline" style={{ width: '100%', justifyContent: 'center', marginBottom: 16, background: 'var(--bg-card)', textDecoration: 'none' }}>
                  <Phone size={17} /> Call Student / Gate Desk ({gateContactPhone})
                </a>
              ) : (
                <button type="button" disabled className="btn-outline" style={{ width: '100%', justifyContent: 'center', marginBottom: 16, opacity: 0.6 }}>
                  <Phone size={17} /> Gate Contact Unavailable
                </button>
              )}

              <form onSubmit={handleDeliveryOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Key size={15} color="#0D9488" /> Enter School Gate Delivery OTP
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4-Digit Gate OTP"
                    value={deliveryOtpInput}
                    onChange={(e) => setDeliveryOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="field-input"
                    style={{ flex: 1, letterSpacing: '3px', fontWeight: 800 }}
                  />
                  <button type="submit" className="btn-teal" style={{ padding: '10px 16px' }}>
                    Verify Gate &amp; Settle
                  </button>
                </div>
              </form>
            </div>
          )}

          <div style={{ marginTop: 16, background: 'var(--bg-card)', padding: 18, borderRadius: 16, border: '1px solid var(--border-light)' }}>
            <h4 style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 10, letterSpacing: '0.05em' }}>PAYMENT DETAILS</h4>

            {order.paymentMode === 'monthly' || order.paymentMode === 'subscription' ? (
              <div>
                <div style={{ fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <CheckCircle size={16} /> Escrow Subscription Covered
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-light)', lineHeight: 1.5 }}>
                  No cash to collect today. Daily 85% rider share (₹{Math.round((order.price || 42) * 0.85)}) credits to your Driver App Wallet automatically upon Gate OTP verification.
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 700, color: '#F97316', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  Emergency Delivery Order (Escrow)
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-light)', lineHeight: 1.5 }}>
                  Pre-paid via LunchMate Escrow. Rider share ₹{Math.round((order.price || 65) * 0.85)} (85%) settles to your Driver App Wallet upon Gate OTP verification.
                </div>
              </div>
            )}
          </div>

          {/* Collapsed Testing & Simulation Sandbox */}
          <div style={{ marginTop: 18, padding: '10px 12px', borderRadius: 12, border: '1px dashed rgba(148,163,184,0.45)' }}>
            <button
              type="button"
              onClick={() => setShowSimSandbox((prev) => !prev)}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                fontSize: '0.74rem',
                fontWeight: 800,
                color: 'var(--text-muted)',
                padding: 0,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sliders size={13} /> Testing Simulation Sandbox
              </span>
              <span>{showSimSandbox ? '▲ Hide' : '▼ Expand'}</span>
            </button>

            {showSimSandbox && (
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {isHeadingToSchool && (
                  <>
                    <button type="button" onClick={handleSimulateAdvanceCorridor} className="btn-outline" style={{ fontSize: '0.72rem', padding: '6px 10px' }}>
                      Step Along Corridor (+34%)
                    </button>
                    <button type="button" onClick={handleSimulateOffRoute} className="btn-outline" style={{ fontSize: '0.72rem', padding: '6px 10px', borderColor: '#EF4444', color: '#EF4444' }}>
                      Trigger Off-Route Warning
                    </button>
                  </>
                )}
                {isHeadingToPickup && (
                  <button type="button" onClick={handleArriveAtDoorstep} className="btn-outline" style={{ fontSize: '0.72rem', padding: '6px 10px' }}>
                    Simulate Doorstep Arrival
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
