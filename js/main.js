import { fetchWeather, requestError } from './api.js';
import { createCityList } from './cities.js';
import { detectLocation } from './geolocation.js';
import { setupSearch } from './search.js';
import { byId, renderLocations, showStation } from './ui.js';

const cities = createCityList();
const locate = byId('locate');
const locationMessage = byId('location-message');
let weatherRequest;
let selectionVersion = 0;

const search = setupSearch(location => {
  if (!cities.add(location)) return false;
  selectionVersion += 1;
  if (!locate.disabled) locationMessage.hidden = true;
  renderList();
  const selected = byId(`select-${location.id}`);
  const list = byId('saved-cities');
  selected.focus({ preventScroll: true });
  list.scrollTop += Math.max(0, selected.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom);
  loadWeather();
  return true;
});

function renderList() {
  renderLocations(cities.locations, cities.selected?.id, selectCity, removeCity);
}

function selectCity(id) {
  if (cities.selected?.id === id) return;
  selectionVersion += 1;
  cities.select(id);
  renderList();
  byId(`select-${id}`).focus({ preventScroll: true });
  loadWeather();
}

function removeCity(id) {
  selectionVersion += 1;
  const wasSelected = cities.selected?.id === id;
  cities.remove(id);
  renderList();
  const next = cities.selected;
  if (next) {
    byId(`select-${next.id}`).focus();
    if (wasSelected) loadWeather();
  } else {
    weatherRequest?.abort();
    showStation('idle');
    search.open(true);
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
  const version = selectionVersion;
  locate.disabled = true;
  locationMessage.hidden = false;
  locationMessage.classList.remove('warning');
  locationMessage.textContent = 'Определяем местоположение…';
  if (!cities.selected) showStation('detecting');

  try {
    const location = await detectLocation();
    const canSwitch = selectionVersion === version;
    const previous = cities.selected;
    cities.add(location, canSwitch);
    renderList();
    locationMessage.hidden = true;
    if (cities.selected !== previous) {
      if (!previous) search.close();
      loadWeather();
    }
  } catch (error) {
    locationMessage.textContent = error.message;
    locationMessage.classList.add('warning');
    if (!cities.selected) {
      showStation('idle');
      search.open();
    }
  } finally {
    locate.disabled = false;
  }
}

byId('refresh').addEventListener('click', loadWeather);
byId('retry-weather').addEventListener('click', loadWeather);
locate.addEventListener('click', useLocation);

renderList();
if (cities.selected) {
  search.close();
  loadWeather();
} else {
  useLocation();
}
