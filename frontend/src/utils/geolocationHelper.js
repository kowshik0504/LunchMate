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
