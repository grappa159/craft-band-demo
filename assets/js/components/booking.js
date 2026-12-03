import { bindDates, formatDate } from './time.js';

// Dialog focus, backdrop handling and copy fallback adapted from elkin-dom-demo and KEEP.
export function initBooking(config, now, schedule, events) {
  const panel = document.querySelector('#panel');
  const title = document.querySelector('#panel-title');
  const form = document.querySelector('#booking-form');
  const { date, time, guests, comment, event: eventField } = form.elements;
  const eventLabel = document.querySelector('#booking-event');
  const result = form.querySelector('.request-result');
  const output = form.querySelector('#request-output');
  const feedback = form.querySelector('#copy-feedback');
  const hours = form.querySelector('#booking-hours');
  const copy = form.querySelector('#copy-request');
  let opener;
  let eventOptions = [];

  guests.min = String(config.booking.minGuests);
  comment.maxLength = config.booking.noteLimit;
  const syncDates = bindDates(form, now);

  function validateTime() {
    const local = now();
    time.setCustomValidity('');
    if (!date.value || !time.value) return;
    if (date.value === local.date && time.value < local.time) {
      time.setCustomValidity('Выберите время, которое ещё не наступило в Ставрополе.');
    } else if (schedule && !schedule.isOpen(date.value, time.value)) {
      time.setCustomValidity('Выберите время в пределах часов работы паба.');
    }
  }

  function showHours() {
    if (!schedule) {
      hours.textContent = 'Часы работы уточняйте по телефону.';
      return;
    }
    if (!date.value || !date.validity.valid) {
      hours.textContent = 'Выберите дату, чтобы увидеть часы работы.';
      return;
    }
    const ranges = schedule.forDate(date.value).map(({ from, to, start, end }) => {
      if (from < 0) return '00:00–' + end;
      return start + '–' + end + (to > 1440 ? ' (следующий день)' : '');
    });
    hours.textContent = ranges.length ? 'Часы работы: ' + ranges.join(', ') + '.' : 'На эту дату паб закрыт по расписанию.';
  }

  function syncEvents() {
    const instant = Date.now();
    const available = events.filter(({ starts }) => starts > instant);
    if (eventOptions.length === available.length && eventOptions.every((item, index) => item === available[index])) return;
    eventOptions = available;
    const selection = eventField.value;
    eventField.replaceChildren(new Option('Без привязки', ''), ...available.map((event) => {
      const local = now(new Date(event.start));
      return new Option(event.title + ' · ' + formatDate(local.date), event.id);
    }));
    if (available.some(({ id }) => id === selection)) eventField.value = selection;
    eventLabel.hidden = !available.length;
  }

  function sync() {
    syncDates();
    syncEvents();
    validateTime();
    showHours();
  }

  document.querySelectorAll('[data-book]').forEach((trigger) => {
    trigger.hidden = false;
    trigger.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = trigger;
      if (!date.value || date.value < now().date) date.value = now().date;
      sync();
      panel.showModal();
      panel.scrollTop = 0;
      title.focus({ preventScroll: true });
    });
  });

  panel.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });
  panel.addEventListener('click', (event) => {
    if (event.target !== panel) return;
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) panel.close();
  });
  form.addEventListener('input', ({ target }) => {
    syncEvents();
    const event = eventOptions.find(({ id }) => id === eventField.value);
    const local = event && now(new Date(event.start));
    if (target === eventField && local) {
      date.value = local.date;
      time.value = local.time;
    }
    if (target === date && local && date.value !== local.date) eventField.value = '';
    result.hidden = true;
    sync();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sync();
    if (!form.reportValidity()) return;
    const lines = [
      'Здравствуйте! Хочу уточнить возможность бронирования столика в ' + config.name + '.',
      'Дата: ' + formatDate(date.value),
      'Время: ' + time.value + ' МСК',
      'Гостей: ' + guests.value,
    ];
    const selected = eventOptions.find(({ id }) => id === eventField.value);
    if (selected) lines.push('Мероприятие: ' + selected.title);
    if (comment.value.trim()) lines.push('Комментарий: ' + comment.value.trim());
    output.value = lines.join('\n');
    feedback.textContent = '';
    result.hidden = false;
    output.focus();
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      feedback.textContent = 'Запрос скопирован.';
    } catch {
      output.focus();
      output.select();
      feedback.textContent = 'Текст выделен. Скопируйте его с клавиатуры или через меню устройства.';
    }
  });
}
