import { fetchWeather, requestError } from './api.js';
import { createCityList } from './cities.js';
import { detectLocation } from './geolocation.js';
import { setupSearch } from './search.js';
import { byId, renderLocations, showStation } from './ui.js';

const cities = createCityList();
const locate = byId('locate');
const locationMessage = byId('location-message');
let weatherRequest;
let locationRequest;
let selectionVersion = 0;

setupSearch(location => {
  if (!cities.add(location)) return false;
  selectionVersion += 1;
  if (!locationRequest) locationMessage.hidden = true;
  renderList();
  queueMicrotask(() => focusCity(location.id));
  loadWeather();
  return true;
});

function focusCity(id) {
  const selected = byId(`select-${id}`);
  const list = byId('saved-cities');
  selected.focus({ preventScroll: true });
  const row = selected.getBoundingClientRect();
  const viewport = list.getBoundingClientRect();
  if (row.top < viewport.top) list.scrollTop += row.top - viewport.top;
  else if (row.bottom > viewport.bottom) list.scrollTop += row.bottom - viewport.bottom;
}

function renderList() {
  renderLocations(cities.locations, cities.selected?.id, selectCity, removeCity);
}

function selectCity(id) {
  if (cities.selected?.id === id) return;
  selectionVersion += 1;
  cities.select(id);
  renderList();
  focusCity(id);
  loadWeather();
}

function removeCity(id) {
  selectionVersion += 1;
  const wasSelected = cities.selected?.id === id;
  cities.remove(id);
  renderList();
  const next = cities.selected;
  if (next) {
    focusCity(next.id);
    if (wasSelected) loadWeather();
  } else {
    weatherRequest?.abort();
    showStation('idle');
    byId('open-search').focus({ preventScroll: true });
  }
}

async function loadWeather() {
  const location = cities.selected;
  if (!location) return;
  if (weatherRequest?.location === location && !weatherRequest.controller.signal.aborted) return;
  weatherRequest?.controller.abort();

  const controller = new AbortController();
  weatherRequest = { controller, location };
  showStation('loading', { location });

  try {
    const weather = await fetchWeather(location, controller.signal);
    if (!controller.signal.aborted) showStation('success', { location, weather });
  } catch (error) {
    if (!controller.signal.aborted) {
      showStation('error', { location, message: requestError(error, 'прогнозов') });
    }
  } finally {
    if (weatherRequest?.controller === controller) weatherRequest = undefined;
  }
}

async function useLocation() {
  const request = Symbol();
  locationRequest = request;
  const version = selectionVersion;
  locationMessage.hidden = false;
  locationMessage.classList.remove('warning');
  locationMessage.textContent = 'Определяем местоположение…';
  if (!cities.selected) showStation('detecting');

  try {
    const location = await detectLocation();
    if (locationRequest !== request) return;
    const canSwitch = selectionVersion === version;
    const previous = cities.selected;
    cities.add(location, canSwitch);
    renderList();
    locationMessage.hidden = true;
    if (cities.selected !== previous) {
      loadWeather();
    }
  } catch (error) {
    if (locationRequest !== request) return;
    locationMessage.textContent = error.message;
    locationMessage.classList.add('warning');
    if (!cities.selected) showStation('idle');
  } finally {
    if (locationRequest === request) locationRequest = undefined;
  }
}

byId('refresh').addEventListener('click', loadWeather);
byId('retry-weather').addEventListener('click', loadWeather);
locate.addEventListener('click', useLocation);

renderList();
if (cities.selected) {
  loadWeather();
} else {
  useLocation();
}
