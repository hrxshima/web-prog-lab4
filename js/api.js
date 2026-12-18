import { normalizeLocation } from './storage.js';
import { currentFields, dailyFields, parseWeather } from './weather.js';

const forecastUrl = 'https://api.open-meteo.com/v1/forecast';
const searchUrl = 'https://geocoding-api.open-meteo.com/v1/search';

class ApiError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

async function requestJson(endpoint, params, signal) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  const timeout = setTimeout(() => controller.abort(new ApiError('timeout')), 12_000);
  signal.addEventListener('abort', cancel, { once: true });
  if (signal.aborted) cancel();

  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) throw new ApiError('http');
    try {
      return await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new ApiError('invalid');
    }
  } catch (error) {
    if (controller.signal.aborted) throw controller.signal.reason;
    if (error instanceof ApiError) throw error;
    throw new ApiError('network');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}

export async function fetchWeather({ latitude, longitude }, signal) {
  const data = await requestJson(forecastUrl, {
    latitude, longitude, current: currentFields.join(','), daily: dailyFields.join(','),
    forecast_days: '3', timezone: 'auto', temperature_unit: 'celsius',
    wind_speed_unit: 'kmh', precipitation_unit: 'mm',
  }, signal);
  const forecast = parseWeather(data);
  if (!forecast) throw new ApiError('invalid');
  return forecast;
}

export async function searchCities(name, signal) {
  const data = await requestJson(searchUrl, { name, count: '8', language: 'en', format: 'json' }, signal);
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.error
    || ('results' in data && !Array.isArray(data.results))) throw new ApiError('invalid');

  const locations = (data.results ?? []).map(result => normalizeLocation({
    ...result,
    region: result?.admin1,
  }));
  if (locations.some(location => !location || typeof location.id !== 'number')) throw new ApiError('invalid');
  return locations;
}

export function requestError(error, subject) {
  if (navigator.onLine === false) return 'You appear to be offline. Check your internet connection and try again.';
  switch (error.kind) {
    case 'http': return `The ${subject} service returned an error. Try again shortly.`;
    case 'timeout': return `The ${subject} request timed out. Try again.`;
    case 'invalid': return `The ${subject} service returned incomplete or invalid data.`;
    default: return `Could not reach the ${subject} service. Check your connection and try again.`;
  }
}
