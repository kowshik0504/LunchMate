import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  Compass, CheckCircle2, School, AlertTriangle
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import rider3dImg from '../assets/delivery_rider_3d.png';
import {
  haversineMeters,
  resampleRoadPath,
  calculateBearing,
  getPositionAlongRoad,
  getStreetNameAtRatio,
  fetchDynamicRoadRoute,
  generateDynamicRoadCorridor,
  resolveChennaiLocality,
  resolveSchoolMeta,
  assignTrafficZones,
} from '../utils/roadRouting';

const createHomeIcon = (label = 'HOME PICKUP') => L.divIcon({
  className: 'custom-map-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="width: 38px; height: 38px; border-radius: 50%; background: linear-gradient(135deg, #10B981, #059669); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 18px rgba(16,185,129,0.7), 0 3px 8px rgba(0,0,0,0.3); border: 2.5px solid #FFFFFF; color: #FFF; font-size: 17px;">
        🏠
      </div>
      <div style="margin-top: 4px; background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(16,185,129,0.5); border-radius: 8px; padding: 2px 8px; color: #34D399; font-size: 0.65rem; font-weight: 800; white-space: nowrap; box-shadow: 0 4px 12px rgba(0,0,0,0.4); letter-spacing: 0.04em;">
        ${label}
      </div>
    </div>
  `,
  iconSize: [60, 60],
  iconAnchor: [30, 20],
});

const createSchoolIcon = (schoolName, gate) => L.divIcon({
  className: 'custom-map-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="width: 42px; height: 42px; border-radius: 50%; background: linear-gradient(135deg, #F97316, #EA580C); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 20px rgba(249,115,22,0.8), 0 4px 10px rgba(0,0,0,0.3); border: 2.5px solid #FFFFFF; color: #FFF; font-size: 19px;">
        🏫
      </div>
      <div style="margin-top: 4px; background: rgba(15, 23, 42, 0.95); border: 1.5px solid rgba(249,115,22,0.6); border-radius: 8px; padding: 3px 9px; color: #FED7AA; font-size: 0.68rem; font-weight: 800; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,0.4);">
        <span>${gate || 'SCHOOL GATE RECEPTION'}</span>
      </div>
    </div>
  `,
  iconSize: [80, 70],
  iconAnchor: [40, 22],
});

const createBikeIcon = (driverName, bearing, speed, trafficType, isOffRoute) => {
  const isFacingWest = bearing > 180 && bearing < 360;
  const scaleX = isFacingWest ? -1 : 1;
  const roadPitch = Math.sin((bearing * Math.PI) / 180) * 8;

  let speedTag = `${speed} km/h • Clear Road 🟢`;
  let statusDotColor = '#10B981';
  let speedColor = '#6EE7B7';
  let pillBorder = '#10B981';
  let pillGlow = 'rgba(16, 185, 129, 0.4)';

  if (isOffRoute) {
    speedTag = `${speed} km/h • Off Corridor ⚠️`;
    statusDotColor = '#EF4444';
    speedColor = '#FCA5A5';
    pillBorder = '#EF4444';
    pillGlow = 'rgba(239, 68, 68, 0.65)';
  } else if (trafficType === 'moderate') {
    speedTag = `${speed} km/h • Moderate 🟡`;
    statusDotColor = '#F59E0B';
    speedColor = '#FDE68A';
    pillBorder = '#F59E0B';
    pillGlow = 'rgba(245, 158, 11, 0.45)';
  } else if (trafficType === 'school_zone') {
    speedTag = `${speed} km/h • School Zone 🏫`;
    statusDotColor = '#F97316';
    speedColor = '#FED7AA';
    pillBorder = '#F97316';
    pillGlow = 'rgba(249, 115, 22, 0.5)';
  }

  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; width: 120px; height: 104px;">
        <div style="position: absolute; top: 22px; left: 35px; width: 50px; height: 50px; border-radius: 50%; background: ${statusDotColor}33; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite; pointer-events: none;"></div>
        <div style="width: 76px; height: 76px; position: relative; z-index: 10; transform: scaleX(${scaleX}) rotate(${roadPitch * scaleX}deg); transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1); filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.45)); display: flex; align-items: center; justify-content: center;">
          <img src="${rider3dImg}" alt="Delivery Rider" style="width: 74px; height: 74px; object-fit: contain; pointer-events: none; user-select: none;" />
        </div>
        <div style="margin-top: -6px; background: #0B1120; border: 1.5px solid ${pillBorder}; border-radius: 20px; padding: 2.5px 10px; color: #FFF; font-size: 0.7rem; font-weight: 800; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,0.65), 0 0 10px ${pillGlow}; display: flex; align-items: center; gap: 6px; z-index: 20;">
          <span style="width: 7px; height: 7px; border-radius: 50%; background: ${statusDotColor}; display: inline-block;"></span>
          <span>${driverName || 'Verified Rider'}</span>
          <span style="color: ${speedColor}; font-size: 0.65rem; border-left: 1px solid rgba(255,255,255,0.2); padding-left: 5px;">${speedTag}</span>
        </div>
      </div>
    `,
    iconSize: [120, 104],
    iconAnchor: [60, 52],
  });
};

function ContinuousBikeFollower({ driverPos, isStopped }) {
  const map = useMap();
  const lastPanTime = useRef(0);
  const lastPos = useRef(driverPos);

  useEffect(() => {
    if (!driverPos) return;
    const now = Date.now();
    const prev = lastPos.current;
    const moved = !prev || Math.abs(driverPos[0] - prev[0]) > 0.00001 || Math.abs(driverPos[1] - prev[1]) > 0.00001;
    if (moved && !isStopped && (now - lastPanTime.current > 250)) {
      map.panTo(driverPos, { animate: true, duration: 0.35, easeLinearity: 0.35 });
      lastPanTime.current = now;
      lastPos.current = driverPos;
    }
  }, [driverPos, isStopped, map]);

  return null;
}

export const LiveMapTracker = ({ order, school: propSchool }) => {
  const { darkMode, parentProfile } = useAppState() || {};
  const STATUS = ORDER_STATUSES;
  const normStatus = normalizeOrderStatus(order?.status);

  const parentAddress = order?.pickupAddress || parentProfile?.deliveryAddress || 'Registered Home Pickup';
  const driverName = order?.driverName || order?.driver || parentProfile?.assignedDriverName || 'Verified Rider';

  const origin = useMemo(() => {
    if (order?.homeCoordinates?.lat && order?.homeCoordinates?.lng) {
      return [Number(order.homeCoordinates.lat), Number(order.homeCoordinates.lng)];
    }
    if (parentProfile?.homeCoordinates?.lat && parentProfile?.homeCoordinates?.lng) {
      return [Number(parentProfile.homeCoordinates.lat), Number(parentProfile.homeCoordinates.lng)];
    }
    if (parentProfile?.addressDetails?.coordinates?.lat && parentProfile?.addressDetails?.coordinates?.lng) {
      return [Number(parentProfile.addressDetails.coordinates.lat), Number(parentProfile.addressDetails.coordinates.lng)];
    }
    return resolveChennaiLocality(parentAddress);
  }, [order?.homeCoordinates, parentProfile?.homeCoordinates, parentProfile?.addressDetails?.coordinates, parentAddress]);

  const schoolMeta = useMemo(() => {
    if (typeof propSchool === 'object' && propSchool?.lat && propSchool?.lng) {
      return {
        lat: Number(propSchool.lat),
        lng: Number(propSchool.lng),
        name: propSchool.name || 'Destination School',
        gate: propSchool.gate || 'Main Campus Security Gate 1',
      };
    }
    if (order?.schoolCoordinates?.lat && order?.schoolCoordinates?.lng) {
      return {
        lat: Number(order.schoolCoordinates.lat),
        lng: Number(order.schoolCoordinates.lng),
        name: order.schoolName || 'Destination School',
        gate: order.receptionGate || 'Main Campus Security Gate 1',
      };
    }
    if (parentProfile?.schoolCoordinates?.lat && parentProfile?.schoolCoordinates?.lng) {
      return {
        lat: Number(parentProfile.schoolCoordinates.lat),
        lng: Number(parentProfile.schoolCoordinates.lng),
        name: parentProfile.schoolName || 'Destination School',
        gate: parentProfile.receptionGate || 'Main Campus Security Gate 1',
      };
    }
    const targetSchoolName = (typeof propSchool === 'string' && propSchool) || order?.schoolName || order?.school || parentProfile?.schoolName || 'Destination School';
    return resolveSchoolMeta(targetSchoolName, parentProfile?.schoolDistrict);
  }, [propSchool, order?.schoolCoordinates, order?.schoolName, order?.school, order?.receptionGate, parentProfile?.schoolCoordinates, parentProfile?.schoolName, parentProfile?.schoolDistrict, parentProfile?.receptionGate]);

  const destination = useMemo(() => [schoolMeta.lat, schoolMeta.lng], [schoolMeta]);
  const targetSchoolName = schoolMeta.name;

  const [activeRouteData, setActiveRouteData] = useState(() =>
    generateDynamicRoadCorridor(origin[0], origin[1], destination[0], destination[1])
  );

  useEffect(() => {
    setActiveRouteData(generateDynamicRoadCorridor(origin[0], origin[1], destination[0], destination[1]));
    let isMounted = true;
    fetchDynamicRoadRoute(origin[0], origin[1], destination[0], destination[1])
      .then((data) => {
        if (isMounted && data?.coords?.length > 0) {
          setActiveRouteData(data);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [origin[0], origin[1], destination[0], destination[1]]);

  const denseRoadPoints = useMemo(() => resampleRoadPath(activeRouteData.coords, 6), [activeRouteData]);

  const cumulativeDistances = useMemo(() => {
    if (!denseRoadPoints || denseRoadPoints.length === 0) return [0];
    const cum = [0];
    for (let i = 0; i < denseRoadPoints.length - 1; i++) {
      cum.push(cum[i] + haversineMeters(denseRoadPoints[i], denseRoadPoints[i + 1]));
    }
    return cum;
  }, [denseRoadPoints]);

  const totalRouteMeters = cumulativeDistances[cumulativeDistances.length - 1] || 1;
  const trafficZones = useMemo(() => assignTrafficZones(denseRoadPoints), [denseRoadPoints]);

  const hasArrived = normStatus === STATUS.AT_SCHOOL_GATE || normStatus === STATUS.DELIVERED;

  // Read REAL synced driver coordinates from order.driverCoords (updated via AppStateContext / BroadcastChannel / API)
  const syncedCoords = order?.driverCoords?.lat && order?.driverCoords?.lng
    ? [Number(order.driverCoords.lat), Number(order.driverCoords.lng)]
    : null;

  const nearestRouteAnalysis = useMemo(() => {
    if (!denseRoadPoints.length) {
      return { pos: origin, index: 0, deviationMeters: 0, ratio: 0 };
    }
    if (hasArrived) {
      return { pos: destination, index: denseRoadPoints.length - 1, deviationMeters: 0, ratio: 1 };
    }
    if (!syncedCoords) {
      return { pos: denseRoadPoints[0], index: 0, deviationMeters: 0, ratio: 0 };
    }

    let bestIdx = 0;
    let minMeters = Infinity;
    for (let i = 0; i < denseRoadPoints.length; i++) {
      const d = haversineMeters(syncedCoords, denseRoadPoints[i]);
      if (d < minMeters) {
        minMeters = d;
        bestIdx = i;
      }
    }
    const ratio = totalRouteMeters > 0 ? Math.min(1, cumulativeDistances[bestIdx] / totalRouteMeters) : 0;
    return {
      pos: syncedCoords,
      index: bestIdx,
      deviationMeters: Math.round(minMeters),
      ratio,
    };
  }, [denseRoadPoints, syncedCoords, hasArrived, origin, destination, cumulativeDistances, totalRouteMeters]);

  const currentDriverPos = nearestRouteAnalysis.pos;
  const currentSegmentIndex = nearestRouteAnalysis.index;
  const progressRatio = nearestRouteAnalysis.ratio;

  const isOffRoute = Boolean(order?.offRouteAlert?.isOffRoute) || (Boolean(syncedCoords) && nearestRouteAnalysis.deviationMeters > 400);
  const offRouteMeters = order?.offRouteAlert?.deviationMeters || nearestRouteAnalysis.deviationMeters;

  const bearing = typeof order?.driverCoords?.bearing === 'number'
    ? order.driverCoords.bearing
    : calculateBearing(currentDriverPos[0], currentDriverPos[1], destination[0], destination[1]);

  const currentTraffic = trafficZones[currentSegmentIndex] || {
    type: 'clear',
    baseSpeed: 30,
    label: 'Clear Corridor',
    color: '#10B981',
    badgeColor: '#ECFDF5',
    textColor: '#059669',
    icon: '🟢',
  };

  const displaySpeed = hasArrived
    ? 0
    : (typeof order?.driverCoords?.speedKmh === 'number' ? order.driverCoords.speedKmh : currentTraffic.baseSpeed);

  const traveledDistance = Math.min(totalRouteMeters, progressRatio * totalRouteMeters);
  const remainingDistanceMeters = Math.max(0, totalRouteMeters - traveledDistance);
  const totalKm = (totalRouteMeters / 1000).toFixed(1);
  const remainingKm = (remainingDistanceMeters / 1000).toFixed(1);
  const progressPercent = Math.min(100, Math.round(progressRatio * 100));

  const traveledPolyline = useMemo(() => {
    return [...denseRoadPoints.slice(0, currentSegmentIndex + 1), currentDriverPos];
  }, [denseRoadPoints, currentSegmentIndex, currentDriverPos]);

  const remainingPolyline = useMemo(() => {
    return [currentDriverPos, ...denseRoadPoints.slice(currentSegmentIndex + 1)];
  }, [denseRoadPoints, currentSegmentIndex, currentDriverPos]);

  const trafficPolylineSegments = useMemo(() => {
    if (remainingPolyline.length < 2) return [];
    const segments = [];
    let currentSegment = [remainingPolyline[0]];
    let currentType = trafficZones[currentSegmentIndex]?.type || 'clear';
    let currentColor = trafficZones[currentSegmentIndex]?.color || '#10B981';

    for (let i = 1; i < remainingPolyline.length; i++) {
      const zone = trafficZones[currentSegmentIndex + i] || { type: 'clear', color: '#10B981' };
      if (zone.type === currentType) {
        currentSegment.push(remainingPolyline[i]);
      } else {
        currentSegment.push(remainingPolyline[i]);
        segments.push({ type: currentType, color: currentColor, positions: currentSegment });
        currentSegment = [remainingPolyline[i]];
        currentType = zone.type;
        currentColor = zone.color;
      }
    }
    if (currentSegment.length > 1) {
      segments.push({ type: currentType, color: currentColor, positions: currentSegment });
    }
    return segments;
  }, [remainingPolyline, trafficZones, currentSegmentIndex]);

  const etaMinutes = useMemo(() => {
    if (hasArrived || traveledDistance >= totalRouteMeters) return 0;
    let totalSeconds = 0;
    for (let i = currentSegmentIndex; i < denseRoadPoints.length - 1; i++) {
      const distM = haversineMeters(denseRoadPoints[i], denseRoadPoints[i + 1]);
      const zoneSpeed = trafficZones[i]?.baseSpeed || 25;
      totalSeconds += distM / (zoneSpeed / 3.6);
    }
    return Math.max(1, Math.round(totalSeconds / 60));
  }, [currentSegmentIndex, denseRoadPoints, trafficZones, hasArrived, traveledDistance, totalRouteMeters]);

  const currentStreetName = getStreetNameAtRatio(progressRatio, activeRouteData.steps, totalRouteMeters);

  return (
    <div style={{
      position: 'relative',
      borderRadius: 24,
      overflow: 'hidden',
      border: isOffRoute
        ? '2px solid #EF4444'
        : (darkMode ? '1.5px solid rgba(249,115,22,0.35)' : '1.5px solid rgba(249,115,22,0.25)'),
      boxShadow: darkMode ? '0 16px 48px rgba(0,0,0,0.6)' : '0 16px 40px rgba(249,115,22,0.12)',
      background: darkMode ? '#070B14' : '#FFF',
    }}>
      {/* Off-Route Warning Banner */}
      {isOffRoute && (
        <div
          data-testid="off-route-warning-banner"
          style={{
            background: '#DC2626',
            color: '#FFFFFF',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: '0.84rem',
            fontWeight: 900,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} />
            <span>
              Off-Route Warning: {driverName} deviated ~{offRouteMeters}m from the Home → School corridor!
            </span>
          </div>
          <span style={{ background: 'rgba(255,255,255,0.2)', padding: '3px 10px', borderRadius: 99, fontSize: '0.72rem' }}>
            SAFETY ALERT ACTIVE
          </span>
        </div>
      )}

      {/* Floating HUD Banner */}
      <div style={{
        position: 'relative',
        zIndex: 1000,
        margin: 14,
        background: darkMode ? 'rgba(11, 17, 32, 0.94)' : 'rgba(255, 255, 255, 0.96)',
        backdropFilter: 'blur(12px)',
        border: darkMode ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(249,115,22,0.3)',
        borderRadius: 18,
        padding: '12px 18px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.22)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #F97316, #EA580C)',
            color: '#FFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.25rem',
          }}>
            🛵
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: '0.94rem', color: darkMode ? '#FFF' : '#0F172A' }}>
                {driverName}
              </span>
              <span style={{
                background: hasArrived ? '#10B981' : isOffRoute ? '#EF4444' : '#EA580C',
                color: '#FFF',
                fontSize: '0.62rem',
                fontWeight: 900,
                padding: '2px 7px',
                borderRadius: 6,
                letterSpacing: '0.04em',
              }}>
                {hasArrived ? 'ARRIVED AT SCHOOL' : isOffRoute ? 'OFF CORRIDOR' : 'LIVE GPS SYNCED'}
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#F97316', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, marginTop: 1 }}>
              <Compass size={12} />
              <span>{hasArrived ? `Arrived at ${schoolMeta.gate}` : `En route near ${currentStreetName}`}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{
            background: darkMode ? 'rgba(255,255,255,0.06)' : currentTraffic.badgeColor,
            border: `1.5px solid ${currentTraffic.color}55`,
            borderRadius: 12,
            padding: '6px 13px',
            display: 'flex',
            alignItems: 'center',
            gap: 7,
          }}>
            <span style={{ fontSize: '0.95rem' }}>{currentTraffic.icon}</span>
            <div>
              <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                Road Corridor
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 900, color: currentTraffic.color, whiteSpace: 'nowrap' }}>
                {hasArrived ? 'Arrived at Gate' : currentTraffic.label}
              </div>
            </div>
          </div>

          <div style={{
            background: darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            borderRadius: 12,
            padding: '6px 13px',
            textAlign: 'center',
            minWidth: 84,
          }}>
            <div style={{ fontSize: '0.62rem', color: darkMode ? '#6EE7B7' : '#059669', fontWeight: 800, textTransform: 'uppercase' }}>
              Live Speed
            </div>
            <div style={{ fontSize: '0.96rem', fontWeight: 900, color: displaySpeed > 0 ? '#059669' : '#64748B' }}>
              {displaySpeed} <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>km/h</span>
            </div>
          </div>

          <div style={{
            background: darkMode ? 'rgba(249,115,22,0.15)' : '#FFF7ED',
            border: '1px solid rgba(249,115,22,0.3)',
            borderRadius: 12,
            padding: '6px 14px',
            textAlign: 'right',
          }}>
            <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              Target School Arrival
            </div>
            <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#EA580C' }}>
              {hasArrived ? 'Arrived at Gate' : `${etaMinutes} mins (${remainingKm} km / ${totalKm} km)`}
            </div>
          </div>
        </div>
      </div>

      {/* Map Container */}
      <div style={{ height: 420, width: '100%', position: 'relative' }}>
        <MapContainer
          center={currentDriverPos}
          zoom={15.5}
          zoomControl={true}
          attributionControl={true}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url={darkMode
              ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
              : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
            }
          />

          <ContinuousBikeFollower driverPos={currentDriverPos} isStopped={hasArrived || displaySpeed === 0} />

          {traveledPolyline.length > 1 && (
            <Polyline
              positions={traveledPolyline}
              pathOptions={{ color: darkMode ? '#64748B' : '#94A3B8', weight: 5, opacity: 0.7, dashArray: '5, 8' }}
            />
          )}

          {trafficPolylineSegments.map((seg, idx) => (
            <React.Fragment key={`traffic-seg-${idx}`}>
              <Polyline
                positions={seg.positions}
                pathOptions={{ color: seg.color, weight: 10, opacity: 0.35, lineCap: 'round', lineJoin: 'round' }}
              />
              <Polyline
                positions={seg.positions}
                pathOptions={{ color: seg.color, weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }}
              />
            </React.Fragment>
          ))}

          <Marker position={origin} icon={createHomeIcon(order?.pickupLabel || 'HOME PICKUP')}>
            <Popup>
              <div style={{ fontSize: '0.82rem', padding: 2 }}>
                <strong style={{ color: '#10B981', display: 'block', marginBottom: 2 }}>🏠 Lunch Picked Up</strong>
                <span>{parentAddress}</span>
              </div>
            </Popup>
          </Marker>

          <Marker position={destination} icon={createSchoolIcon(targetSchoolName, schoolMeta.gate)}>
            <Popup>
              <div style={{ fontSize: '0.84rem', padding: 2 }}>
                <strong style={{ color: '#EA580C', display: 'block', marginBottom: 3 }}>🏫 Destination School</strong>
                {targetSchoolName}
              </div>
            </Popup>
          </Marker>

          <Marker
            position={currentDriverPos}
            icon={createBikeIcon(driverName, bearing, displaySpeed, currentTraffic.type, isOffRoute)}
            zIndexOffset={1000}
          >
            <Popup>
              <div style={{ fontSize: '0.84rem', padding: 2 }}>
                <strong style={{ color: '#F97316' }}>🛵 {driverName}</strong><br />
                Speed: {displaySpeed} km/h<br />
                Remaining: {remainingKm} km of {totalKm} km
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>

      {/* Bottom Live Milestone Bar */}
      <div style={{
        padding: '16px 20px',
        background: darkMode ? '#0B1120' : '#FFFDF9',
        borderTop: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
      }}>
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 800, marginBottom: 6 }}>
            <span style={{ color: darkMode ? '#E2E8F0' : '#334155', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: hasArrived ? '#10B981' : '#F97316', display: 'inline-block' }} />
              Live Delivery Progress: {progressPercent}%
            </span>
            <span style={{ color: '#F97316' }}>
              Target Bell: {parentProfile?.lunchTime || order?.lunchTime || '12:30 PM'}
            </span>
          </div>
          <div style={{ width: '100%', height: 6, background: darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{
              width: `${progressPercent}%`,
              height: '100%',
              background: isOffRoute ? '#EF4444' : 'linear-gradient(90deg, #10B981, #F97316)',
              borderRadius: 99,
              transition: 'width 0.2s ease',
            }} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, fontSize: '0.76rem' }}>
          <div style={{
            background: darkMode ? 'rgba(16,185,129,0.12)' : '#ECFDF5',
            border: '1px solid rgba(16,185,129,0.3)',
            borderRadius: 10,
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <CheckCircle2 size={14} color="#10B981" />
            <div>
              <div style={{ fontWeight: 800, color: '#059669' }}>Home Pickup</div>
              <div style={{ fontSize: '0.66rem', color: darkMode ? '#A7F3D0' : '#047857' }}>Completed ✓</div>
            </div>
          </div>

          <div style={{
            background: hasArrived ? (darkMode ? 'rgba(16,185,129,0.12)' : '#ECFDF5') : (darkMode ? 'rgba(249,115,22,0.18)' : '#FFF7ED'),
            border: hasArrived ? '1px solid rgba(16,185,129,0.3)' : '1.5px solid rgba(249,115,22,0.45)',
            borderRadius: 10,
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: hasArrived ? '#10B981' : '#F97316' }} />
            <div>
              <div style={{ fontWeight: 800, color: hasArrived ? '#059669' : '#EA580C' }}>Corridor Transit</div>
              <div style={{ fontSize: '0.66rem', color: hasArrived ? '#059669' : '#F97316' }}>
                {hasArrived ? 'Corridor Completed' : `${remainingKm} km left of ${totalKm} km`}
              </div>
            </div>
          </div>

          <div style={{
            background: hasArrived ? (darkMode ? 'rgba(249,115,22,0.2)' : '#FFF7ED') : (darkMode ? 'rgba(255,255,255,0.03)' : '#F8FAFC'),
            border: hasArrived ? '1.5px solid #F97316' : (darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0'),
            borderRadius: 10,
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <School size={14} color={hasArrived ? '#EA580C' : '#94A3B8'} />
            <div>
              <div style={{ fontWeight: 800, color: hasArrived ? '#EA580C' : (darkMode ? '#94A3B8' : '#64748B') }}>
                Gate Handshake
              </div>
              <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                {hasArrived ? 'Arrived at Gate 🔔' : `${schoolMeta.gate.split(' ')[0]} Drop`}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
