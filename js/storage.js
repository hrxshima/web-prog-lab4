export const STORAGE_KEY = 'weather-exe.locations.v1';
export const DEVICE_ID = 'current-location';
export const DEVICE_NAME = 'Моё местоположение';

export function normalizeLocation(value) {
  if (!value || typeof value !== 'object') return null;
  const { id, name, latitude, longitude, region, country, timezone } = value;
  const hasId = id === DEVICE_ID || (Number.isSafeInteger(id) && id > 0);
  if (!hasId || typeof name !== 'string' || !name.trim()
    || !Number.isFinite(latitude) || Math.abs(latitude) > 90
    || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;

  return {
    id,
    name: id === DEVICE_ID ? DEVICE_NAME : name.trim(),
    latitude,
    longitude,
    region: typeof region === 'string' ? region.trim() : '',
    country: typeof country === 'string' ? country.trim() : '',
    timezone: typeof timezone === 'string' ? timezone.trim() : '',
  };
}

export function readState(storage) {
  try {
    const saved = JSON.parse((storage ?? globalThis.localStorage).getItem(STORAGE_KEY));
    if (!Array.isArray(saved?.locations)) return { locations: [], selectedId: null };

    const locations = new Map();
    for (const value of saved.locations) {
      const location = normalizeLocation(value);
      if (location && !locations.has(location.id)) locations.set(location.id, location);
    }

    return {
      locations: [...locations.values()],
      selectedId: locations.has(saved.selectedId) ? saved.selectedId : locations.keys().next().value ?? null,
    };
  } catch {
    return { locations: [], selectedId: null };
  }
}

export function writeState(state, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The application can still use its in-memory state.
  }
}
