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
    remove.setAttribute('aria-label', `Удалить «${location.name}»`);
    remove.addEventListener('click', () => onRemove(location.id));
    row.append(select, remove);
    return row;
  }));

  list.scrollTop = currentScroll;
  byId('empty-locations').hidden = locations.length > 0;
}

const metrics = [
  ['feels-like', 'apparent_temperature', '\u00a0°С'], ['humidity', 'relative_humidity_2m', '\u00a0%'],
  ['wind', 'wind_speed_10m', '\u00a0км/ч'], ['precipitation', 'precipitation', '\u00a0мм'],
];
const dayFormat = { weekday: 'long' };
const dateFormat = { day: 'numeric', month: 'short' };
const displayNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const degrees = value => `${displayNumber.format(value)}°`;

function renderForecast(days) {
  const forecast = byId('forecast-grid');
  for (const card of forecast.querySelectorAll('.forecast-day')) card.remove();
  byId('forecast-empty').hidden = Boolean(days);
  if (!days) return;

  for (const [index, day] of days.entries()) {
    const card = element('article', '', 'forecast-day');
    const title = element('h3', calendarLabel(day.date, dayFormat));
    const date = element('time', `${index === 0 ? 'Сегодня · ' : ''}${calendarLabel(day.date, dateFormat)}`);
    date.dateTime = day.date;
    const type = weatherType(day.code);
    const range = element('p', '', 'forecast-range');
    for (const [label, value] of [['Мин.', day.low], ['Макс.', day.high]]) {
      const measurement = element('span');
      measurement.append(element('span', label), ' ', element('span', degrees(value), 'forecast-value'));
      range.append(measurement);
    }
    card.append(title, date, icon(type.icon, 64), element('p', type.label, 'forecast-condition'), range);
    forecast.append(card);
  }
}

export function showStation(state, { location, weather, message } = {}) {
  const locationName = location?.id === DEVICE_ID ? 'Текущая локация' : location?.name;
  const pending = state === 'loading' || state === 'detecting';
  const success = state === 'success';
  const failed = state === 'error';
  const overlay = pending || failed;
  const title = {
    loading: 'Загружаем прогноз…',
    detecting: 'Определяем местоположение…',
    error: 'Ошибка',
  }[state];

  document.querySelector('.current').dataset.state = state;
  byId('refresh').disabled = !location || pending;
  byId('onboarding').hidden = state !== 'idle';
  byId('reading').hidden = !success;
  byId('weather-overlay').hidden = !overlay;
  byId('overlay-title').textContent = title ?? '';
  byId('overlay-message').textContent = message ?? (overlay ? locationName ?? '' : '');
  byId('progress').hidden = !pending;
  byId('retry-weather').hidden = !failed;
  byId('forecast-grid').setAttribute('aria-busy', String(state === 'loading'));
  byId('forecast-empty').textContent = {
    loading: 'Загружаем прогноз на три дня…',
    error: 'Прогноз недоступен.',
  }[state] ?? 'Здесь появится прогноз на три дня.';
  byId('status-text').textContent = {
    idle: 'Ожидание выбора города',
    success: locationName && `Прогноз загружен · ${locationName}`,
    error: `Ошибка. ${message}`,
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

  const city = byId('weather-city');
  city.textContent = city.title = locationName;
  const date = byId('weather-date');
  date.dateTime = weather.date;
  date.textContent = calendarLabel(weather.date, { ...dayFormat, ...dateFormat });
  byId('weather-icon').src = `./assets/icons/${type.icon}.svg`;
  const temperature = displayNumber.formatToParts(weather.current.temperature_2m);
  byId('temperature-value').replaceChildren(...temperature.map(({ type, value }) =>
    type === 'decimal' ? element('span', value, 'temperature-decimal') : value));
  byId('condition').textContent = type.label;
  byId('updated').textContent = `Обновлено в ${localClock(weather.timezone)} по местному времени`;
  for (const [id, field, suffix] of metrics) {
    byId(id).replaceChildren(element('span', displayNumber.format(weather.current[field]), 'metric-value'), suffix);
  }
  renderForecast(weather.forecast);
}
