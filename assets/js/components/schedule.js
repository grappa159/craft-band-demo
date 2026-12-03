import { russianPlural } from './time.js';

const fullDay = 24 * 60;
const dayLabels = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const minuteLabels = { one: 'минуту', few: 'минуты', many: 'минут', other: 'минуты' };

export function timeToMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function weekday(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function createSchedule(settings) {
  if (!settings?.groups.length) return null;
  const byDay = Array.from({ length: 7 }, () => []);
  settings.groups.forEach((group) => {
    const opening = timeToMinutes(group.from);
    const closing = timeToMinutes(group.to);
    const interval = { opening, closing: closing <= opening ? closing + fullDay : closing, group };
    group.days.forEach((day) => { byDay[day].push(interval); });
  });
  byDay.forEach((intervals) => intervals.sort((a, b) => a.opening - b.opening));

  function getPeriods(date, offset = 0) {
    const day = (weekday(date) + offset + 7) % 7;
    return byDay[day].map(({ opening, closing, group }) => ({
      from: opening + offset * fullDay,
      to: closing + offset * fullDay,
      start: group.from,
      end: group.to,
      weekday: day,
    }));
  }

  function forDate(date) {
    return [...getPeriods(date, -1), ...getPeriods(date)]
      .filter(({ from, to }) => to > 0 && from < fullDay);
  }

  function isOpen(date, time) {
    const minute = timeToMinutes(time);
    return forDate(date).some(({ from, to }) => minute >= from && minute < to);
  }

  function status({ date, time }) {
    const minute = timeToMinutes(time);
    const periods = forDate(date);
    const current = periods.find(({ from, to }) => from <= minute && minute < to);
    if (current) {
      const remaining = current.to - minute;
      const detail = remaining <= settings.closingNoticeMinutes
        ? `Закрывается через ${remaining} ${minuteLabels[russianPlural.select(remaining)]}`
        : `Открыто до ${current.end}`;
      return { open: true, short: 'Открыто', detail };
    }

    let next = periods.find(({ from }) => from > minute);
    let offset = 1;
    while (!next && offset <= 7) {
      [next] = getPeriods(date, offset);
      if (!next) offset += 1;
    }
    const day = next && next.from < fullDay ? 'сегодня' : (offset === 1 ? 'завтра' : dayLabels[next?.weekday]);
    return { open: false, short: 'Закрыто', detail: next ? `Откроется ${day} в ${next.start}` : 'Закрыто' };
  }

  return { settings, forDate, isOpen, status };
}

export function initSchedule(schedule) {
  if (!schedule) return;
  const hours = document.querySelector('#hours');
  const list = document.querySelector('#hours-list');
  document.querySelector('#hours-source').href = schedule.settings.source;
  schedule.settings.groups.forEach(({ label, from, to }) => {
    const row = document.createElement('div');
    const day = document.createElement('dt');
    const times = document.createElement('dd');
    day.textContent = label;
    times.textContent = `${from} — ${to}`;
    row.append(day, times);
    list.append(row);
  });
  hours.hidden = false;

  const statusFields = [...document.querySelectorAll('[data-status-wrap]')].map((element) => ({
    element,
    shortLabel: element.querySelector('[data-status-short]'),
    detailLabel: element.querySelector('[data-status-detail]'),
  }));
  return (local) => {
    const { short, detail, open } = schedule.status(local);
    for (const { element, shortLabel, detailLabel } of statusFields) {
      element.dataset.open = String(open);
      element.hidden = false;
      if (shortLabel) shortLabel.textContent = short;
      if (detailLabel) detailLabel.textContent = detail;
    }
  };
}
