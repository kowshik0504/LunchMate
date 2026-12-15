/**
 * Reverse-geocodes lat/lng via OpenStreetMap Nominatim into structured locality fields
 * with clean coordinate fallbacks on timeout or offline error.
 */
export async function reverseGeocodePosition(lat, lng, defaultCity = 'Chennai') {
  const coordLabel = `Live GPS (${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E)`;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    if (!data?.address) {
      return { resolved: coordLabel, street: '', village: '', city: '', postcode: '', matchedAddress: false };
    }
    const a = data.address;
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    const village = a.neighbourhood || a.suburb || a.village || a.city_district || a.town || '';
    const city = a.city || a.town || a.county || defaultCity;
    const postcode = a.postcode ? a.postcode.replace(/\D/g, '').slice(0, 6) : '';
    const place = [a.road || a.pedestrian || a.suburb || street, village, city].filter(Boolean).join(', ');
    const resolved = place || data.display_name?.split(',').slice(0, 3).join(', ') || coordLabel;
    return { resolved, street, village, city, postcode, matchedAddress: true };
  } catch {
    return { resolved: coordLabel, street: '', village: '', city: '', postcode: '', matchedAddress: false };
  }
}

/**
 * Forward-geocodes a user address or place query via OpenStreetMap Nominatim.
 * Returns normalized lat/lng coordinates or null when unreachable/unmatched.
 */
export async function geocodeSearchQuery(query, { regionHint = 'Tamil Nadu, India' } = {}) {
  const clean = String(query || '').trim();
  if (!clean) return null;
  const fullQuery = clean.toLowerCase().includes('india') ? clean : `${clean}, ${regionHint}`;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(fullQuery)}`,
      { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const lat = Number(rows[0].lat);
    const lng = Number(rows[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, displayName: rows[0].display_name || clean };
  } catch {
    return null;
  }
}

/**
 * Acquires current device geolocation with optional network fallback retry and reverse geocoding.
 */
export function detectDevicePositionWithAddress({
  onStart,
  onPosition,
  onAddress,
  onError,
  enableHighAccuracy = true,
  timeout = 10000,
  retryLowAccuracyOnFail = false,
  defaultCity = 'Chennai',
}) {
  if (onStart) onStart();
  if (!navigator.geolocation) {
    if (onError) onError(new Error('Geolocation unsupported'));
    return;
  }

  const handleSuccess = (pos) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const accuracy = Math.round(pos.coords.accuracy || 10);
    if (onPosition) onPosition({ lat, lng, accuracy });
    reverseGeocodePosition(lat, lng, defaultCity).then((geo) => {
      if (onAddress) onAddress({ lat, lng, accuracy, ...geo });
    });
  };

  const handleFailure = (err) => {
    if (retryLowAccuracyOnFail) {
      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        (err2) => {
          if (onError) onError(err2);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
      return;
    }
    if (onError) onError(err);
  };

  navigator.geolocation.getCurrentPosition(handleSuccess, handleFailure, {
    enableHighAccuracy,
    timeout,
    maximumAge: 0,
  });
}
