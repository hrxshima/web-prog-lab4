const codes = {
  0: ['Ясно', 'sun', 'clear'],
  1: ['Преимущественно ясно', 'sun', 'clear'],
  2: ['Переменная облачность', 'partly', 'partly'],
  3: ['Пасмурно', 'cloud', 'overcast'],
  45: ['Туман', 'fog', 'fog'],
  48: ['Туман с изморозью', 'fog', 'fog'],
  51: ['Слабая морось', 'rain', 'rain'],
  53: ['Умеренная морось', 'rain', 'rain'],
  55: ['Сильная морось', 'rain', 'rain'],
  56: ['Слабая ледяная морось', 'rain', 'rain'],
  57: ['Сильная ледяная морось', 'rain', 'rain'],
  61: ['Небольшой дождь', 'rain', 'rain'],
  63: ['Умеренный дождь', 'rain', 'rain'],
  65: ['Сильный дождь', 'showers', 'rain'],
  66: ['Слабый ледяной дождь', 'rain', 'rain'],
  67: ['Сильный ледяной дождь', 'showers', 'rain'],
  71: ['Небольшой снег', 'snow', 'snow'],
  73: ['Умеренный снег', 'snow', 'snow'],
  75: ['Сильный снег', 'snow', 'snow'],
  77: ['Снежные зёрна', 'snow', 'snow'],
  80: ['Слабый ливень', 'showers', 'rain'],
  81: ['Умеренный ливень', 'showers', 'rain'],
  82: ['Сильный ливень', 'showers', 'rain'],
  85: ['Слабый снежный заряд', 'snow', 'snow'],
  86: ['Сильный снежный заряд', 'snow', 'snow'],
  95: ['Гроза', 'storm', 'storm'],
  96: ['Гроза с мелким градом', 'storm', 'storm'],
  97: ['Сильная гроза', 'storm', 'storm'],
  99: ['Гроза с крупным градом', 'storm', 'storm'],
};
const nightIcons = { sun: 'moon', partly: 'partly-night' };

export const currentFields = [
  'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day',
  'precipitation', 'weather_code', 'wind_speed_10m',
];
export const dailyFields = ['weather_code', 'temperature_2m_max', 'temperature_2m_min'];

export function weatherType(code, isDay = true) {
  const [label, icon, scene] = codes[code] ?? ['Погодные условия неизвестны', 'cloud', 'overcast'];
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
    new Intl.DateTimeFormat('ru-RU', { timeZone: value });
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
  return new Intl.DateTimeFormat('ru-RU', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}

export function localClock(timezone, instant = new Date()) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(instant);
}
