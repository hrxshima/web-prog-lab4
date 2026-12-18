const codes = {
  0: ['Clear sky', 'sun', 'clear'],
  1: ['Mainly clear', 'sun', 'clear'],
  2: ['Partly cloudy', 'partly', 'partly'],
  3: ['Overcast', 'cloud', 'overcast'],
  45: ['Fog', 'fog', 'fog'],
  48: ['Rime fog', 'fog', 'fog'],
  51: ['Light drizzle', 'rain', 'rain'],
  53: ['Moderate drizzle', 'rain', 'rain'],
  55: ['Dense drizzle', 'rain', 'rain'],
  56: ['Light freezing drizzle', 'rain', 'rain'],
  57: ['Dense freezing drizzle', 'rain', 'rain'],
  61: ['Light rain', 'rain', 'rain'],
  63: ['Moderate rain', 'rain', 'rain'],
  65: ['Heavy rain', 'showers', 'rain'],
  66: ['Light freezing rain', 'rain', 'rain'],
  67: ['Heavy freezing rain', 'showers', 'rain'],
  71: ['Light snowfall', 'snow', 'snow'],
  73: ['Moderate snowfall', 'snow', 'snow'],
  75: ['Heavy snowfall', 'snow', 'snow'],
  77: ['Snow grains', 'snow', 'snow'],
  80: ['Light rain showers', 'showers', 'rain'],
  81: ['Moderate rain showers', 'showers', 'rain'],
  82: ['Heavy rain showers', 'showers', 'rain'],
  85: ['Light snow showers', 'snow', 'snow'],
  86: ['Heavy snow showers', 'snow', 'snow'],
  95: ['Thunderstorm', 'storm', 'storm'],
  96: ['Thunderstorm with light hail', 'storm', 'storm'],
  97: ['Heavy thunderstorm', 'storm', 'storm'],
  99: ['Thunderstorm with heavy hail', 'storm', 'storm'],
};
const nightIcons = { sun: 'moon', partly: 'partly-night' };

export const currentFields = [
  'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day',
  'precipitation', 'weather_code', 'wind_speed_10m',
];
export const dailyFields = ['weather_code', 'temperature_2m_max', 'temperature_2m_min'];

export function weatherType(code, isDay = true) {
  const [label, icon, scene] = codes[code] ?? ['Unknown conditions', 'cloud', 'overcast'];
  return { label, icon: isDay ? icon : nightIcons[icon] ?? icon, scene };
}

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isTimeZone(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function parseWeather(data) {
  const { current, daily, timezone } = data ?? {};
  const time = typeof current?.time === 'string' && current.time.match(/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d$/);
  const localDate = time?.[1];

  if (!isTimeZone(timezone) || !isDate(localDate)
    || !currentFields.every(field => Number.isFinite(current[field]))
    || ![0, 1].includes(current.is_day)
    || !Array.isArray(daily?.time) || daily.time.length !== 3
    || !daily.time.every(isDate) || daily.time[0] !== localDate
    || !dailyFields.every(field => Array.isArray(daily[field])
      && daily[field].length === 3 && Array.from(daily[field]).every(Number.isFinite))) return null;

  return {
    current,
    timezone,
    date: localDate,
    forecast: daily.time.map((date, index) => ({
      date,
      code: daily.weather_code[index],
      low: daily.temperature_2m_min[index],
      high: daily.temperature_2m_max[index],
    })),
  };
}

// The daily timestamps are calendar dates local to the forecast location.
export function calendarLabel(date, options) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}

export function localClock(timezone, instant = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(instant);
}
