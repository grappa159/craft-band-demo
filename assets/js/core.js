import { venue } from './config.js';
import { initNavigation } from './components/navigation.js';
import { createZonedClock, initAtmosphere } from './components/time.js';
import { createSchedule, initSchedule } from './components/schedule.js';
import { initBooking } from './components/booking.js';
import { initEvents, initMenu, prepareEvents } from './components/editorial.js';

const { contacts, components } = venue;
const now = createZonedClock(venue.timeZone);
const schedule = createSchedule(components.schedule ? venue.schedule : null);
const events = components.events ? prepareEvents(venue.events) : [];

document.querySelectorAll('[data-contact]').forEach((link) => {
  link.href = contacts[link.dataset.contact];
  if ('phoneLabel' in link.dataset) link.textContent = contacts.phoneLabel;
});
document.querySelector('[data-address]').textContent = contacts.address;
const socials = document.querySelector('#socials');
for (const { label, url } of contacts.socials) {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = label;
  socials.append(link);
}
socials.hidden = !socials.childElementCount;

initNavigation();
const updateSchedule = initSchedule(schedule);
const updateEvents = components.events ? initEvents(events, now, contacts.address) : undefined;
document.querySelector('#agenda').hidden = !components.events;
document.querySelectorAll('a[href="#agenda"]').forEach((link) => { link.hidden = !components.events; });
document.querySelector('#kitchen').hidden = !components.kitchen;
document.querySelectorAll('[data-kitchen-link]').forEach((link) => { link.hidden = !components.kitchen; });
if (components.kitchen && initMenu(venue.kitchen)) document.querySelector('#kitchen-note').hidden = true;

document.querySelector('.hero').style.setProperty('--vinyl-duration', `${venue.atmosphere.vinylSeconds}s`);
initAtmosphere(now, venue.atmosphere, components.atmosphere, (local, instant) => {
  updateSchedule?.(local);
  updateEvents?.(instant);
});
if (components.booking && typeof HTMLDialogElement !== 'undefined') initBooking(venue, now, schedule, events);

const copyAddress = document.querySelector('#copy-address');
const addressFeedback = document.querySelector('#address-feedback');
copyAddress.hidden = false;
copyAddress.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(contacts.address);
    addressFeedback.textContent = 'Адрес скопирован.';
  } catch {
    addressFeedback.textContent = contacts.address;
    const range = document.createRange();
    range.selectNodeContents(addressFeedback);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
});

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('is-visible');
      observer.unobserve(target);
    }
  }, { threshold: .12 });
  document.querySelectorAll('.display').forEach((title) => {
    title.dataset.reveal = '';
    observer.observe(title);
  });
}
