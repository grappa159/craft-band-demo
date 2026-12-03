// Zoned calendar parts adapted from grappa159/haku-demo, assets/site.js.
export function createZonedClock(timeZone) {
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  return (instant = new Date()) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${parts.hour}:${parts.minute}`,
      hour: Number(parts.hour) + Number(parts.minute) / 60,
    };
  };
}

export function followingDay(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().split('T')[0];
}

const calendarFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
});

export function formatDate(date) {
  return calendarFormat.format(new Date(`${date}T00:00:00Z`));
}

export const russianPlural = new Intl.PluralRules('ru');

export function bindDates(form, now) {
  const arrival = form.elements.arrival;
  const departure = form.elements.departure;
  const date = form.elements.date;
  const lastArrival = '9999-12-30';
  const lastDate = '9999-12-31';
  if (date) date.max = lastDate;
  if (arrival) arrival.max = lastArrival;
  if (departure) departure.max = lastDate;

  function sync() {
    const today = now().date;
    if (date) date.min = today;
    if (!arrival || !departure) return;
    arrival.min = today;
    const dateToFollow = /^\d{4}-\d{2}-\d{2}$/.test(arrival.value) && arrival.value >= today && arrival.value <= lastArrival
      ? arrival.value
      : today;
    const earliest = followingDay(dateToFollow);
    departure.min = earliest;
    departure.setCustomValidity(departure.value && departure.value < earliest
      ? 'Выберите дату выезда позже даты заезда.' : '');
  }
  sync();
  form.addEventListener('input', sync);
  form.addEventListener('focusin', sync);
  return sync;
}

export function initAtmosphere(now, settings, enabled, onTick) {
  const clocks = document.querySelectorAll('#clock, [data-clock]');
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const { phases, glowSeconds } = settings;

  function update() {
    const instant = new Date();
    const local = now(instant);
    for (const clock of clocks) {
      clock.textContent = local.time;
      clock.dateTime = local.time;
    }
    if (enabled) {
      const { hour } = local;
      const phase = phases.find(({ start, end }) => start < end
        ? hour >= start && hour < end
        : hour >= start || hour < end);
      if (phase) root.dataset.light = phase.id;
    }
    onTick(local, instant);
  }

  clocks.forEach((clock) => { clock.closest('.local-clock, [data-local-time]').hidden = false; });
  let timer;
  function scheduleClock() {
    clearTimeout(timer);
    update();
    if (document.hidden) return;
    timer = setTimeout(scheduleClock, 60_000 - (Date.now() % 60_000) + 10);
  }
  document.addEventListener('visibilitychange', scheduleClock);
  scheduleClock();

  if (!enabled) return;
  hero.style.setProperty('--effect-duration', `${glowSeconds}s`);
  if (!('IntersectionObserver' in window)) return;
  let inView = false;
  const syncMotion = () => hero.classList.toggle('glow-active', inView && !document.hidden);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncMotion();
  });
  observer.observe(hero);
  document.addEventListener('visibilitychange', syncMotion);
}
