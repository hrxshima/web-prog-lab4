import { DEVICE_ID, readState, writeState } from './storage.js';

export function locationSubtitle({ name, region, country }) {
  return [...new Set([region, country])].filter(part => part && part !== name).join(', ');
}

export function createCityList() {
  const state = readState();

  return {
    get locations() { return state.locations; },
    get selected() { return state.locations.find(location => location.id === state.selectedId); },
    add(location, select = true) {
      const index = state.locations.findIndex(saved => saved.id === location.id);
      if (index >= 0 && location.id !== DEVICE_ID) return false;
      if (index >= 0) state.locations[index] = location;
      else state.locations.push(location);
      if (select || state.selectedId === null) state.selectedId = location.id;
      writeState(state);
      return true;
    },
    select(id) {
      if (!state.locations.some(location => location.id === id)) return;
      state.selectedId = id;
      writeState(state);
    },
    remove(id) {
      state.locations = state.locations.filter(location => location.id !== id);
      if (state.selectedId === id) state.selectedId = state.locations[0]?.id ?? null;
      writeState(state);
    },
  };
}
