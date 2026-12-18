import { requestError, searchCities } from './api.js';
import { locationSubtitle } from './cities.js';
import { byId } from './ui.js';

export function setupSearch(onChoose) {
  const form = byId('city-form');
  const input = byId('city-input');
  const toggle = byId('open-search');
  const results = byId('search-results');
  const message = byId('search-message');
  const retry = byId('retry-search');
  let suggestions = [];
  let activeIndex = -1;
  let delay;
  let request;

  function setMessage(text = '', type = '') {
    message.textContent = text;
    message.className = ['search-message', type].filter(Boolean).join(' ');
    message.hidden = !text;
    input.setAttribute('aria-invalid', String(type === 'warning' && retry.hidden));
  }

  function setActive(index) {
    activeIndex = index;
    [...results.children].forEach((option, position) => {
      option.setAttribute('aria-selected', String(position === index));
    });
    const option = results.children[index];
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      if (option.offsetTop < results.scrollTop) results.scrollTop = option.offsetTop;
      if (option.offsetTop + option.offsetHeight > results.scrollTop + results.clientHeight) {
        results.scrollTop = option.offsetTop + option.offsetHeight - results.clientHeight;
      }
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function setExpanded(expanded) {
    input.setAttribute('aria-expanded', String(expanded));
    results.hidden = !expanded;
    if (!expanded) setActive(-1);
  }

  function cancelSearch() {
    clearTimeout(delay);
    request?.abort();
    request = undefined;
    suggestions = [];
    setExpanded(false);
    results.replaceChildren();
    retry.hidden = true;
  }

  function open(focus = false) {
    form.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    if (focus) input.focus();
  }

  function close() {
    cancelSearch();
    setMessage();
    input.value = '';
    toggle.setAttribute('aria-expanded', 'false');
    form.hidden = true;
  }

  function choose(location) {
    if (onChoose(location)) close();
    else {
      setExpanded(false);
      setMessage('This city is already saved.', 'warning');
    }
  }

  function renderSuggestions() {
    results.replaceChildren(...suggestions.map((location, index) => {
      const option = document.createElement('li');
      option.id = `result-${index}`;
      option.className = 'search-option';
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.textContent = location.name;
      const subtitle = locationSubtitle(location);
      if (subtitle) {
        const description = document.createElement('small');
        description.textContent = subtitle;
        option.append(description);
      }
      option.addEventListener('mousedown', event => event.preventDefault());
      option.addEventListener('click', () => choose(location));
      return option;
    }));
    setExpanded(document.activeElement === input);
  }

  async function search(query) {
    const controller = new AbortController();
    request = controller;
    setMessage('Searching cities...', 'busy');

    try {
      const matches = await searchCities(query, controller.signal);
      if (controller.signal.aborted) return;
      suggestions = matches;
      if (!matches.length) setMessage('No cities found. Try a different name.', 'warning');
      else {
        renderSuggestions();
        setMessage(`${matches.length} ${matches.length === 1 ? 'match' : 'matches'} found. Choose a city.`);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      retry.hidden = false;
      setMessage(requestError(error, 'city search'), 'warning');
    } finally {
      if (request === controller) request = undefined;
    }
  }

  function handleInput(wait = 300) {
    cancelSearch();
    const query = input.value.trim();
    if (!query) setMessage('Enter a city name.', 'warning');
    else if (query.length < 2) setMessage('Enter at least two characters.', 'warning');
    else {
      setMessage();
      delay = setTimeout(() => search(query), wait);
    }
  }

  toggle.addEventListener('click', () => open(true));
  byId('start-search').addEventListener('click', () => open(true));
  input.addEventListener('input', () => handleInput());
  input.addEventListener('focus', () => {
    if (suggestions.length && input.getAttribute('aria-invalid') !== 'true') setExpanded(true);
  });
  retry.addEventListener('click', () => {
    input.focus();
    handleInput(0);
  });

  input.addEventListener('keydown', event => {
    const { key } = event;
    if ((key === 'ArrowDown' || key === 'ArrowUp') && suggestions.length) {
      event.preventDefault();
      setExpanded(true);
      const next = key === 'ArrowDown'
        ? (activeIndex + 1) % suggestions.length
        : (activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1);
      setActive(next);
    }
    if (key === 'Escape' && !results.hidden) {
      event.preventDefault();
      setExpanded(false);
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!results.hidden && activeIndex >= 0) choose(suggestions[activeIndex]);
    else if (suggestions.length) {
      setExpanded(true);
      setActive(0);
    } else if (input.value.trim().length < 2) handleInput();
    else if (!message.textContent) setMessage('Select a city from the search results.');
  });

  form.addEventListener('focusout', event => {
    if (event.relatedTarget && !form.contains(event.relatedTarget)) setExpanded(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!form.contains(event.target)) setExpanded(false);
  });

  return { open, close };
}
