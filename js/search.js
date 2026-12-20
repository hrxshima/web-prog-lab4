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
  const start = byId('start-search');
  const viewport = window.visualViewport;
  let suggestions = [];
  let activeIndex = -1;
  let delay;
  let request;
  let openedByUser = false;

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

  function positionForm() {
    if (form.hidden) return;
    const anchor = toggle.getBoundingClientRect();
    const inset = 8;
    const viewportTop = viewport?.offsetTop ?? 0;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const viewportHeight = viewport?.height ?? window.innerHeight;
    const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
    const height = Math.min(370, Math.max(0, viewportHeight - 2 * inset));
    const width = Math.min(anchor.width, viewportWidth - 2 * inset);
    const top = Math.max(viewportTop + inset,
      Math.min(anchor.bottom + inset, viewportTop + viewportHeight - height - inset));
    const left = Math.max(viewportLeft + inset,
      Math.min(anchor.left, viewportLeft + viewportWidth - width - inset));

    form.style.top = `${top}px`;
    form.style.left = `${left}px`;
    form.style.width = `${width}px`;
    form.style.maxHeight = `${height}px`;
    const fitsBelowAnchor = anchor.bottom >= viewportTop && anchor.bottom + inset <= top;
    const visible = openedByUser || fitsBelowAnchor;
    form.style.visibility = visible ? '' : 'hidden';
    toggle.setAttribute('aria-expanded', String(visible));
  }

  function open(focus = false) {
    openedByUser = focus;
    form.hidden = false;
    positionForm();
    if (focus) input.focus({ preventScroll: true });
  }

  function close() {
    openedByUser = false;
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
      setMessage('Этот город уже добавлен.', 'warning');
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
    setMessage('Ищем города…', 'busy');

    try {
      const matches = await searchCities(query, controller.signal);
      if (controller.signal.aborted) return;
      suggestions = matches;
      if (!matches.length) setMessage('Города не найдены. Попробуй другое название.', 'warning');
      else {
        renderSuggestions();
        setMessage(`Результатов: ${matches.length}. Выбери город из списка.`);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      retry.hidden = false;
      setMessage(requestError(error, 'поиска городов'), 'warning');
    } finally {
      if (request === controller) request = undefined;
    }
  }

  function handleInput(wait = 300) {
    cancelSearch();
    const query = input.value.trim();
    if (!query) setMessage('Введи название города.', 'warning');
    else if (query.length < 2) setMessage('Введи не менее двух символов.', 'warning');
    else {
      setMessage();
      delay = setTimeout(() => search(query), wait);
    }
  }

  toggle.addEventListener('click', () => open(true));
  start.addEventListener('click', () => open(true));
  window.addEventListener('resize', positionForm);
  window.addEventListener('scroll', positionForm, { passive: true });
  viewport?.addEventListener('resize', positionForm);
  viewport?.addEventListener('scroll', positionForm, { passive: true });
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
    if (key === 'Escape') {
      event.preventDefault();
      if (!results.hidden) setExpanded(false);
      else {
        close();
        toggle.focus({ preventScroll: true });
      }
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!results.hidden && activeIndex >= 0) choose(suggestions[activeIndex]);
    else if (suggestions.length) {
      setExpanded(true);
      setActive(0);
    } else if (input.value.trim().length < 2) handleInput();
    else if (!message.textContent) setMessage('Выбери город из результатов поиска.');
  });

  form.addEventListener('focusout', event => {
    if (event.relatedTarget && !form.contains(event.relatedTarget)) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!form.hidden && !form.contains(event.target) && !toggle.contains(event.target) && !start.contains(event.target)) close();
  });

  return { open, close };
}
