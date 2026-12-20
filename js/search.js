import { requestError, searchCities } from './api.js';
import { locationSubtitle } from './cities.js';
import { byId } from './ui.js';

export function setupSearch(onChoose) {
  const dialog = byId('city-dialog');
  const form = byId('city-form');
  const input = byId('city-input');
  const results = byId('search-results');
  const message = byId('search-message');
  const retry = byId('retry-search');
  const viewport = window.visualViewport;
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

  function fitDialog() {
    const height = viewport?.height ?? window.innerHeight;
    const width = viewport?.width ?? document.documentElement.clientWidth;
    dialog.style.setProperty('--dialog-center-y', `${(viewport?.offsetTop ?? 0) + height / 2}px`);
    dialog.style.setProperty('--dialog-center-x', `${(viewport?.offsetLeft ?? 0) + width / 2}px`);
    dialog.style.setProperty('--dialog-height', `${Math.max(0, height - 24)}px`);
    dialog.style.setProperty('--dialog-width', `${Math.max(0, width - 24)}px`);
  }

  function open() {
    if (dialog.open) return;
    reset();
    fitDialog();
    dialog.showModal();
  }

  function reset() {
    cancelSearch();
    setMessage('Введи название города.');
    input.value = '';
  }

  function choose(location) {
    if (onChoose(location)) dialog.close();
    else setMessage('Этот город уже добавлен.', 'warning');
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
    setExpanded(true);
  }

  async function search(query) {
    const controller = new AbortController();
    request = controller;
    setMessage('Ищем города…', 'busy');

    try {
      const matches = await searchCities(query, controller.signal);
      if (controller.signal.aborted || !dialog.open) return;
      suggestions = matches;
      if (!matches.length) setMessage('Города не найдены. Попробуй другое название.', 'warning');
      else {
        renderSuggestions();
        setMessage(`Результатов: ${matches.length}. Выбери город из списка.`);
      }
    } catch (error) {
      if (controller.signal.aborted || !dialog.open) return;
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

  byId('open-search').addEventListener('click', open);
  byId('start-search').addEventListener('click', open);
  byId('close-city-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { top, right, bottom, left } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
  const refit = () => { if (dialog.open) fitDialog(); };
  window.addEventListener('resize', refit);
  viewport?.addEventListener('resize', refit);
  viewport?.addEventListener('scroll', refit, { passive: true });
  input.addEventListener('input', () => handleInput());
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
}
