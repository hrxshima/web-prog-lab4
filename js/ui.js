import { locationSubtitle } from './cities.js';
import { DEVICE_ID } from './storage.js';
import { calendarLabel, localClock, weatherType } from './weather.js';

export const byId = id => document.getElementById(id);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function icon(name, size) {
  const image = element('img');
  image.src = `./assets/icons/${name}.svg`;
  image.alt = '';
  image.width = image.height = size;
  return image;
}

export function renderLocations(locations, selectedId, onSelect, onRemove) {
  const list = byId('saved-cities');
  const currentScroll = list.scrollTop;

  list.replaceChildren(...locations.map(location => {
    const row = element('li', '', 'saved-row');
    const select = element('button', '', 'saved-city');
    select.type = 'button';
    select.id = `select-${location.id}`;
    const name = element('span', location.name);
    const subtitle = locationSubtitle(location);
    if (subtitle) name.append(element('small', subtitle, 'saved-subtitle'));
    select.append(icon(location.id === DEVICE_ID ? 'pin' : 'folder', 19), name);
    if (location.id === selectedId) select.setAttribute('aria-current', 'true');
    select.addEventListener('click', () => onSelect(location.id));

    const remove = element('button', '×', 'remove-city');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Remove ${location.name}`);
    remove.addEventListener('click', () => onRemove(location.id));
    row.append(select, remove);
    return row;
  }));

  list.scrollTop = currentScroll;
  byId('empty-locations').hidden = locations.length > 0;
}

const metrics = [
  ['feels-like', 'apparent_temperature', '°C'], ['humidity', 'relative_humidity_2m', '%'],
  ['wind', 'wind_speed_10m', ' km/h'], ['precipitation', 'precipitation', ' mm'],
];
const dayFormat = { weekday: 'long' };
const dateFormat = { day: 'numeric', month: 'short' };
const displayNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const degrees = value => `${displayNumber.format(value)}°`;

function renderForecast(days) {
  const forecast = byId('forecast-grid');
  for (const card of forecast.querySelectorAll('.forecast-day')) card.remove();
  byId('forecast-empty').hidden = Boolean(days);
  if (!days) return;

  for (const [index, day] of days.entries()) {
    const card = element('article', '', 'forecast-day');
    const title = element('h3', calendarLabel(day.date, dayFormat));
    const date = element('time', `${index === 0 ? 'Today · ' : ''}${calendarLabel(day.date, dateFormat)}`);
    date.dateTime = day.date;
    const type = weatherType(day.code);
    const range = element('p', '', 'forecast-range');
    for (const [label, value] of [['Low', day.low], ['High', day.high]]) {
      const measurement = element('span');
      measurement.append(element('span', label), ' ', element('span', degrees(value), 'forecast-value'));
      range.append(measurement);
    }
    card.append(title, date, icon(type.icon, 44), element('p', type.label, 'forecast-condition'), range);
    forecast.append(card);
  }
}

export function showStation(state, { location, weather, message } = {}) {
  const pending = state === 'loading' || state === 'detecting';
  const success = state === 'success';
  const failed = state === 'error';
  const overlay = pending || failed;
  const title = {
    loading: 'Loading weather...',
    detecting: 'Detecting location...',
    error: 'Warning',
  }[state];

  document.querySelector('.current').dataset.state = state;
  byId('refresh').disabled = !location || pending;
  byId('onboarding').hidden = state !== 'idle';
  byId('reading').hidden = !success;
  byId('weather-overlay').hidden = !overlay;
  byId('overlay-title').textContent = title ?? '';
  byId('overlay-message').textContent = message ?? (location && overlay ? location.name : '');
  byId('progress').hidden = !pending;
  byId('retry-weather').hidden = !failed;
  byId('forecast-grid').setAttribute('aria-busy', String(state === 'loading'));
  byId('forecast-empty').textContent = {
    loading: 'Loading the three-day forecast...',
    error: 'Forecast unavailable.',
  }[state] ?? 'Your three-day forecast will appear here.';
  byId('status-text').textContent = {
    idle: 'Waiting for location',
    success: weather && `Weather ready for ${location.name}`,
    error: `Warning. ${message}`,
  }[state] ?? title;
  byId('updated').hidden = !success;

  const landscape = byId('landscape');
  if (!success) {
    landscape.dataset.scene = 'clear';
    landscape.removeAttribute('data-night');
    for (const [id] of metrics) byId(id).textContent = '—';
    renderForecast();
    return;
  }

  const isDay = weather.current.is_day === 1;
  const type = weatherType(weather.current.weather_code, isDay);
  landscape.dataset.scene = type.scene;
  landscape.toggleAttribute('data-night', !isDay);

  byId('weather-city').textContent = location.name;
  const date = byId('weather-date');
  date.dateTime = weather.date;
  date.textContent = calendarLabel(weather.date, { ...dayFormat, ...dateFormat });
  byId('weather-icon').src = `./assets/icons/${type.icon}.svg`;
  byId('temperature-value').textContent = displayNumber.format(weather.current.temperature_2m);
  byId('condition').textContent = type.label;
  byId('updated').textContent = `Updated ${localClock(weather.timezone)} local time`;
  for (const [id, field, suffix] of metrics) {
    byId(id).replaceChildren(element('span', displayNumber.format(weather.current[field]), 'metric-value'), suffix);
  }
  renderForecast(weather.forecast);
}
