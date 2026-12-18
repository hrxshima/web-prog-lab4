import { test } from 'node:test';
import assert from 'node:assert/strict';
import { romanizeQuery } from '../js/api.js';
import { calendarLabel, localClock, parseWeather, weatherType } from '../js/weather.js';
import { DEVICE_ID, normalizeLocation, readState, STORAGE_KEY, writeState } from '../js/storage.js';

test('WMO codes cover each documented condition and fall back safely', () => {
  const groups = {
    clear: [0, 1],
    partly: [2],
    overcast: [3],
    fog: [45, 48],
    rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82],
    snow: [71, 73, 75, 77, 85, 86],
    storm: [95, 96, 97, 99],
  };
  for (const [scene, codes] of Object.entries(groups)) {
    for (const code of codes) {
      assert.equal(weatherType(code).scene, scene, `WMO ${code}`);
      assert.notEqual(weatherType(code).label, 'Погодные условия неизвестны');
    }
  }
  assert.equal(weatherType(0, false).icon, 'moon');
  assert.equal(weatherType(2, false).icon, 'partly-night');
  assert.deepEqual(weatherType(999), { label: 'Погодные условия неизвестны', icon: 'cloud', scene: 'overcast' });
});

test('Forecast validates the response and preserves zero and negative values', () => {
  const response = {
    timezone: 'Europe/Helsinki',
    current: { time: '2026-12-18T16:30', temperature_2m: -2, relative_humidity_2m: 78,
      apparent_temperature: -4, is_day: 0, precipitation: 0, weather_code: 71, wind_speed_10m: 0 },
    daily: {
      time: ['2026-12-18', '2026-12-19', '2026-12-20'],
      weather_code: [71, 3, 0],
      temperature_2m_max: [-1, 0, 1],
      temperature_2m_min: [-5, -4, -7],
    },
  };
  assert.equal(parseWeather(response).current.precipitation, 0);
  assert.deepEqual(parseWeather(response).forecast[2], { date: '2026-12-20', code: 0, low: -7, high: 1 });
  for (const change of [
    { timezone: 'Somewhere/Unknown' }, { current: { ...response.current, precipitation: null } },
    { daily: { ...response.daily, weather_code: [1, 3] } },
    { daily: { ...response.daily, time: ['2026-12-18', '2026-12-19', '2026-12-32'] } },
  ]) assert.equal(parseWeather({ ...response, ...change }), null);
});

test('Date labels preserve the city calendar and update time uses its time zone', () => {
  assert.equal(calendarLabel('2026-12-18', { weekday: 'long' }), 'пятница');
  const instant = new Date('2026-12-18T23:10:00Z');
  assert.equal(localClock('Asia/Tokyo', instant), '08:10');
  assert.equal(localClock('America/New_York', instant), '18:10');
});

test('Locations validate IDs and coordinates and keep same-name cities with distinct IDs', () => {
  const paris = { id: 2988507, name: ' Paris ', latitude: 48.85341, longitude: 2.3488 };
  const texas = { id: 4717560, name: 'Paris', latitude: 33.66094, longitude: -95.55551 };
  const device = { ...paris, id: DEVICE_ID };
  assert.equal(normalizeLocation({ ...paris, latitude: 91 }), null);
  assert.equal(normalizeLocation({ ...paris, id: 'Paris' }), null);
  assert.equal(normalizeLocation(device).name, 'Моё местоположение');
  const storage = {
    getItem: key => {
      assert.equal(key, STORAGE_KEY);
      return JSON.stringify({ locations: [paris, texas, { ...paris, name: 'Duplicate' }, {}], selectedId: texas.id });
    },
  };
  assert.deepEqual(readState(storage), {
    locations: [normalizeLocation(paris), normalizeLocation(texas)], selectedId: texas.id,
  });
});

test('Corrupt or blocked storage cannot prevent startup or location changes', () => {
  const empty = { locations: [], selectedId: null };
  const blocked = {
    getItem() { throw new Error('Storage disabled'); },
    setItem() { throw new Error('Storage disabled'); },
  };
  assert.deepEqual(readState({ getItem: () => '{' }), empty);
  assert.deepEqual(readState(blocked), empty);
  assert.doesNotThrow(() => writeState(empty, blocked));
});

test('Russian queries fall back to common English names and transliteration', () => {
  assert.equal(romanizeQuery('Хельсинки'), 'helsinki');
  assert.equal(romanizeQuery('Москва'), 'Moscow');
  assert.equal(romanizeQuery('Санкт-Петербург'), 'Saint Petersburg');
  assert.equal(romanizeQuery('Токио, Japan'), 'Tokyo, japan');
});
