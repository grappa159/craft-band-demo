import { formatDate } from './time.js';

function node(tag, value = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function textLink(label, url) {
  const link = node('a', label);
  link.href = url;
  return link;
}

export function initMenu(menu) {
  const categories = menu.filter(({ items }) => items.length);
  if (!categories.length) return false;
  const interactive = document.querySelector('#menu-interactive');
  const list = interactive.querySelector('#dishes');
  const feedback = interactive.querySelector('#menu-feedback');
  const choices = interactive.querySelector('.menu-filters');
  const search = interactive.querySelector('#dish-query');
  const allItems = categories.flatMap(({ items }) => items);
  const groups = [{ label: 'Всё меню', items: allItems }, ...categories];
  let selected = 0;
  const buttons = groups.map(({ label }, index) => {
    const button = node('button', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      selected = index;
      render(true);
    });
    return button;
  });

  function render(announce) {
    const { label, items } = groups[selected];
    const query = search.value.trim().toLocaleLowerCase('ru');
    const matches = items.filter(({ name, ingredients }) =>
      [name, ingredients].join(' ').toLocaleLowerCase('ru').includes(query));
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
    list.replaceChildren(...matches.map(({ name, ingredients, price, source }) => {
      const row = node('li');
      row.append(node('strong', name));
      if (ingredients) row.append(node('span', ingredients));
      if (price) row.append(node('span', price));
      if (source) row.append(textLink('Источник', source));
      return row;
    }));
    if (!matches.length) list.append(node('li', 'По этому запросу ничего не найдено.'));
    if (announce) feedback.textContent = label + ' · позиций: ' + matches.length;
  }

  search.closest('label').hidden = allItems.length < 20;
  search.addEventListener('input', () => render(true));
  choices.append(...buttons);
  render(false);
  interactive.hidden = false;
  return true;
}

const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', day: 'numeric', timeZone: 'UTC' });

export function prepareEvents(events) {
  return events.map((event) => ({ ...event, starts: Date.parse(event.start), ends: Date.parse(event.end) }))
    .filter(({ id, starts, ends, url }) => id && url && Number.isFinite(starts) && ends > starts)
    .sort((a, b) => a.starts - b.starts);
}

function asICalTime(value) {
  return new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function escapeICal(value) {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

function foldICal(line) {
  const encoder = new TextEncoder();
  const segments = [''];
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      segments.push(' ');
      bytes = 1;
    }
    segments[segments.length - 1] += character;
    bytes += size;
  }
  return segments.join('\r\n');
}

function downloadCalendar(event, address) {
  const details = [event.description, event.admission, event.endApproximate ? 'Время окончания ориентировочное.' : '']
    .filter(Boolean).join('\n');
  const contents = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Craft Band Pub//Live Events//RU',
    'BEGIN:VEVENT',
    'UID:' + event.id + '@craft-band-demo',
    'DTSTAMP:' + asICalTime(Date.now()),
    'DTSTART:' + asICalTime(event.starts),
    'DTEND:' + asICalTime(event.ends),
    'SUMMARY:' + escapeICal(event.title),
    'LOCATION:' + escapeICal(address),
    'DESCRIPTION:' + escapeICal(details),
    'URL:' + (event.officialUrl || event.url),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(foldICal).join('\r\n');
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }));
  const download = textLink('', url);
  download.download = event.id + '.ics';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderEvent(event, zoned, current, address) {
  const start = zoned(new Date(event.start));
  const end = zoned(new Date(event.end));
  const date = node('time', '', 'micro');
  date.dateTime = event.start;
  const monthDay = monthFormat.format(new Date(start.date + 'T00:00:00Z'));
  date.textContent = monthDay + ' ' + start.date.slice(0, 4);
  const poster = node('div', '', 'poster');
  poster.append(date, node('h3', event.title), node('p', event.format, 'micro'));

  const details = node('div', '', 'event-details');
  const timeRange = start.time + '–' + (event.endApproximate ? '≈' : '')
    + (end.date !== start.date ? end.date.slice(-2) + ' числа, ' : '') + end.time + ' МСК';
  details.append(node('p', timeRange, 'event-time'), node('p', event.description));
  if (event.admission) details.append(node('p', event.admission, 'event-admission micro'));

  const actions = node('div', '', 'event-actions actions');
  actions.append(textLink('Карточка в городской афише', event.url));
  if (event.officialUrl) actions.append(textLink('Анонс организатора', event.officialUrl));
  if (event.starts > current) {
    const calendar = node('button', 'В календарь');
    calendar.type = 'button';
    calendar.addEventListener('click', () => downloadCalendar(event, address));
    actions.append(calendar);
  }
  details.append(actions);
  const article = node('article', '', 'agenda-entry');
  article.dataset.artwork = event.artwork || 'groove';
  article.append(poster, details);
  return article;
}

function countdown(milliseconds) {
  const total = Math.ceil(milliseconds / 60000);
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const label = [days && days + ' д', hours && hours + ' ч', minutes + ' мин'].filter(Boolean).join(' ');
  return { label, iso: 'P' + days + 'DT' + hours + 'H' + minutes + 'M' };
}

function dateFilter(id, container, zoned, address) {
  const tools = document.querySelector('#' + id + '-tools');
  const input = document.querySelector('#' + id + '-date');
  const feedback = document.querySelector('#' + id + '-feedback');
  let timeline = [];
  let current = 0;

  function render(interactive) {
    const matches = timeline.filter(({ start }) => !input.value || zoned(new Date(start)).date === input.value);
    const cards = matches.map((event) => renderEvent(event, zoned, current, address));
    if (interactive) cards.forEach((card) => card.classList.add('is-changing'));
    container.replaceChildren(...cards);
    if (interactive) feedback.textContent = 'Событий: ' + matches.length;
  }

  input.addEventListener('change', () => render(true));
  return (events, now) => {
    timeline = events;
    current = now;
    const selection = input.value;
    const dates = [...new Set(events.map(({ start }) => zoned(new Date(start)).date))];
    input.replaceChildren(new Option('Все даты', ''), ...dates.map((date) => new Option(formatDate(date), date)));
    if (dates.length > 1 && dates.includes(selection)) input.value = selection;
    tools.hidden = dates.length < 2;
    render(false);
  };
}

export function initEvents(timeline, zoned, address) {
  const empty = document.querySelector('#agenda-empty');
  const archive = document.querySelector('#archive');
  const next = document.querySelector('[data-next-event]');
  const nextTitle = next.querySelector('[data-event-title]');
  const nextClock = next.querySelector('[data-countdown]');
  const renderUpcoming = dateFilter('upcoming', document.querySelector('#upcoming'), zoned, address);
  const renderArchive = dateFilter('archive', document.querySelector('#past-events'), zoned, address);
  let previousState;

  return (instant) => {
    const current = instant.getTime();
    const active = timeline.filter(({ ends }) => ends > current);
    const finished = timeline.filter(({ ends }) => ends <= current);
    const state = active.map(({ id, starts }) => id + ':' + (starts <= current)).join(',') + '/' + finished.length;
    if (state !== previousState) {
      renderUpcoming(active, current);
      renderArchive(finished.reverse(), current);
      empty.hidden = Boolean(active.length);
      archive.hidden = !finished.length;
      previousState = state;
    }
    const nearest = active.find(({ starts }) => starts > current);
    next.hidden = !nearest;
    if (!nearest) return;
    nextTitle.textContent = nearest.title;
    const { label, iso } = countdown(nearest.starts - current);
    nextClock.textContent = '· через ' + label;
    nextClock.dateTime = iso;
  };
}
