/**
 * Canonical Google Maps URL builders to avoid duplicate hardcoded query strings across components.
 */

export function buildGoogleMapsPlaceUrl(coords, fallbackLabel = '') {
  if (coords && Number.isFinite(Number(coords.lat)) && Number.isFinite(Number(coords.lng))) {
    const lat = Number(coords.lat).toFixed(6);
    const lng = Number(coords.lng).toFixed(6);
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }
  const query = String(fallbackLabel || '').trim();
  return query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : 'https://www.google.com/maps';
}

export function buildGoogleMapsDirectionsUrl(originCoords, destCoords) {
  if (
    originCoords &&
    destCoords &&
    Number.isFinite(Number(originCoords.lat)) &&
    Number.isFinite(Number(originCoords.lng)) &&
    Number.isFinite(Number(destCoords.lat)) &&
    Number.isFinite(Number(destCoords.lng))
  ) {
    return `https://www.google.com/maps/dir/?api=1&origin=${Number(originCoords.lat).toFixed(6)},${Number(originCoords.lng).toFixed(6)}&destination=${Number(destCoords.lat).toFixed(6)},${Number(destCoords.lng).toFixed(6)}&travelmode=two-wheeler`;
  }
  return buildGoogleMapsPlaceUrl(destCoords || originCoords);
}
