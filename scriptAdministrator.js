// Admin page
const $ = (id) => document.getElementById(id);
const { esc, naira, amount, day, time } = store;
const DEFAULT_FLYER = 'images/event-default.png';

// Sample buyers. Real purchases made in this browser are added to them.
const SAMPLE_STUDENTS = [
  { name: 'Chioma Ibrahim', matric: '201110045', email: 'chioma@university.edu', events: [3, 2] },
  { name: 'Morayo Bakare', matric: '201108932', email: 'morayo@university.edu', events: [3] },
  { name: 'Zainab Ahmed', matric: '201109567', email: 'zainab@university.edu', events: [1, 2, 3, 4] },
  { name: 'Emeka Okoro', matric: '201111234', email: 'emeka@university.edu', events: [1, 4] }
];

if (!store.isAdmin()) window.location.replace('index.html');
else start();

function start() {
  $('logoutBtn').addEventListener('click', store.logout);
  setupTabs();
  setupEventForm();
  setupRowActions();
  setupSettings();

  const search = $('studentSearch');
  const clear = search.parentElement.querySelector('button');
  search.addEventListener('input', () => { clear.hidden = !search.value; renderStudents(); });
  clear.addEventListener('click', () => { search.value = ''; clear.hidden = true; renderStudents(); search.focus(); });

  $('refreshBtn').addEventListener('click', () => { render(); showInfo('Up to date'); });

  render();
  ['eventsUpdated', 'storeUpdated', 'storage'].forEach((name) => window.addEventListener(name, render));
}

function render() {
  renderStatistics();
  renderEvents();
  renderStudents();
  renderReports();
}

// ---------- Numbers at the top ----------
function renderStatistics() {
  const stats = eventManager.getStatistics();
  $('totalEvents').textContent = stats.onSale;
  $('totalEventsMeta').textContent = `Out of ${stats.totalEvents} in total`;
  $('totalTickets').textContent = stats.ticketsSold.toLocaleString();
  $('totalTicketsMeta').textContent = `Out of ${stats.capacity.toLocaleString()} available`;
  $('totalRevenue').textContent = stats.revenue >= 1e6 ? `₦${(stats.revenue / 1e6).toFixed(2)}m` : amount(stats.revenue);
  $('activeStudents').textContent = students().length;
}

// ---------- Events ----------
function status(event) {
  if (eventManager.isPast(event)) return 'Past';
  if (event.status !== 'active') return 'Hidden from students';
  return eventManager.ticketsLeft(event) ? 'On sale' : 'Sold out';
}

function renderEvents() {
  const events = eventManager.getAllEvents().sort((a, b) => a.date.localeCompare(b.date));
  $('eventsTableBody').innerHTML = events.map((event) => {
    const active = event.status === 'active';
    const name = esc(event.name);
    return `
      <div class="table-row">
        <div><strong>${name}</strong><br><span class="small muted">${status(event)}</span></div>
        <div>${day(event.date)}, ${time(event.time)}<br><span class="small muted">${esc(event.location)}</span></div>
        <div class="num">${event.soldTickets.toLocaleString()} <span class="muted">of ${event.maxTickets.toLocaleString()}</span></div>
        <div class="num">${naira(event.price)}</div>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-action="edit" data-id="${event.id}" title="Edit" aria-label="Edit ${name}">${icon('pencil')}</button>
          <button type="button" class="icon-btn" data-action="toggle" data-id="${event.id}" title="${active ? 'Hide' : 'Show'}" aria-label="${active ? 'Hide' : 'Show'} ${name}">${icon(active ? 'eyeoff' : 'eye')}</button>
          <button type="button" class="icon-btn danger" data-action="delete" data-id="${event.id}" title="Delete" aria-label="Delete ${name}">${icon('trash')}</button>
        </div>
      </div>`;
  }).join('') || '<div class="empty"><h3>No events yet</h3><p>Create one and students can start buying tickets.</p></div>';
}

function setupRowActions() {
  let deleting = null;

  $('eventsTableBody').addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const event = eventManager.getEventById(button.dataset.id);
    if (!event) return;

    if (button.dataset.action === 'edit') openEventForm(event);
    if (button.dataset.action === 'toggle') {
      const updated = eventManager.toggleEventStatus(event.id);
      if (updated.status === 'active') {
        announce(updated);
        showSuccess('Event is on sale', `${event.name} is now visible to students.`);
      } else {
        showSuccess('Event hidden', `Students can no longer see ${event.name}.`);
      }
    }
    if (button.dataset.action === 'delete') {
      deleting = event;
      $('deleteText').textContent = `${event.name} will be removed for good. Students keep tickets they already have.`;
      $('deleteDialog').showModal();
    }
  });

  $('confirmDelete').addEventListener('click', () => {
    eventManager.deleteEvent(deleting.id);
    $('deleteDialog').close();
    showSuccess('Event deleted', deleting.name);
  });
}

// Tell students once, the first time an event an admin made goes on sale
function announce(event) {
  if (!event.createdAt || event.announced || eventManager.isPast(event)) return;
  store.notify('everyone', `New event: ${event.name}`, `${day(event.date)} at ${time(event.time)}, ${event.location}. ${event.price ? `Tickets are ${amount(event.price)}.` : 'Entry is free.'}`);
  eventManager.updateEvent(event.id, { announced: true });
}

// ---------- Create and edit ----------
let editing = null;
let flyer = null;

function showFlyer(src) {
  flyer = src;
  $('eventImagePreview').hidden = !src;
  if (src) $('eventImagePreview').src = src;
}

function openEventForm(event = null) {
  editing = event;
  const form = $('eventForm');
  form.reset();
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => setFieldError(el, ''));
  $('modalTitle').textContent = event ? 'Edit event' : 'Create event';
  // New events can't be in the past. Old ones can still be edited.
  $('eventDate').min = event ? '' : EventManager.dateFromToday(0);
  if (event) {
    $('eventName').value = event.name;
    $('eventDate').value = event.date;
    $('eventTime').value = event.time;
    $('eventLocation').value = event.location;
    $('eventDescription').value = event.description;
    $('eventPrice').value = event.price;
    $('eventMaxTickets').value = event.maxTickets;
    $('eventCategory').value = event.category;
  }
  showFlyer(event ? event.image : null);
  $('eventModal').showModal();
}

// Shrinks the flyer first. Full-size photos would fill the browser's storage.
async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const c = canvas.getContext('2d');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function setupEventForm() {
  $('createEventBtn').addEventListener('click', () => openEventForm());

  $('eventImageInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      showFlyer(await shrinkImage(file));
      setFieldError(e.target, '');
    } catch {
      e.target.value = '';
      setFieldError(e.target, 'That file isn’t an image this browser can open. Try a JPG or PNG.');
    }
  });

  $('eventForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateForm(e.target)) return;

    const sold = editing ? eventManager.getEventById(editing.id).soldTickets : 0;
    const maxTickets = Math.floor(Number($('eventMaxTickets').value));
    if (maxTickets < sold) {
      setFieldError($('eventMaxTickets'), `${sold} are already sold, so enter ${sold} or more.`);
      $('eventMaxTickets').focus();
      return;
    }
    const date = $('eventDate').value;
    if (!editing && date < EventManager.dateFromToday(0)) {
      setFieldError($('eventDate'), 'Pick today or a later date.');
      $('eventDate').focus();
      return;
    }

    const data = {
      name: $('eventName').value.trim(),
      time: $('eventTime').value,
      location: $('eventLocation').value.trim(),
      description: $('eventDescription').value.trim(),
      price: Math.floor(Number($('eventPrice').value)),
      maxTickets,
      category: $('eventCategory').value,
      image: flyer || DEFAULT_FLYER
    };
    if (!editing || date !== editing.date) data.date = date;

    try {
      if (editing) {
        eventManager.updateEvent(editing.id, data);
        $('eventModal').close();
        showSuccess('Changes saved', data.name);
      } else {
        const hidden = store.settings().approval;
        const event = eventManager.createEvent({ ...data, status: hidden ? 'inactive' : 'active' });
        if (!hidden) announce(event);
        $('eventModal').close();
        showSuccess('Event created', hidden ? 'It stays hidden until you show it.' : 'Students can buy tickets now.');
      }
    } catch (error) {
      showError('Event not saved', error.message);
    }
  });
}

// ---------- Purchases ----------
function students() {
  const list = new Map();
  SAMPLE_STUDENTS.forEach((s) => {
    const events = s.events.map((id) => EventManager.samples().find((e) => e.id === id));
    list.set(s.matric, { ...s, events: events.map((e) => e.name), tickets: events.length, spent: events.reduce((sum, e) => sum + e.price, 0) });
  });
  store.purchases().map(store.withEvent).forEach((p) => {
    const s = list.get(p.matric) || { name: p.buyer, matric: p.matric, email: p.email, events: [], tickets: 0, spent: 0 };
    list.set(p.matric, { ...s, events: [...new Set([...s.events, p.title])], tickets: s.tickets + p.quantity, spent: s.spent + p.total });
  });
  return [...list.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderStudents() {
  const query = $('studentSearch').value.trim().toLowerCase();
  const found = students().filter((s) => [s.name, s.matric, s.email].some((v) => v.toLowerCase().includes(query)));
  $('studentsList').innerHTML = found.map((s) => `
    <div class="student-item">
      <div class="person">
        <span class="avatar" aria-hidden="true">${esc(s.name.split(/\s+/).map((n) => n[0]).join('').slice(0, 2).toUpperCase())}</span>
        <div>
          <strong>${esc(s.name)}</strong> <span class="muted num">${esc(s.matric)}</span><br>
          <span class="muted">${esc(s.email)}</span><br>
          <span class="small muted">${esc(s.events.join(', '))}</span>
        </div>
      </div>
      <p class="num"><strong>${s.tickets} ${s.tickets === 1 ? 'ticket' : 'tickets'}</strong><br><span class="muted">${amount(s.spent)} spent</span></p>
    </div>`).join('') || '<div class="empty"><h3>No students found</h3><p>Check the spelling, or search by ID.</p></div>';
}

// ---------- Reports ----------
function renderReports() {
  const events = eventManager.getAllEvents().sort((a, b) => b.soldTickets - a.soldTickets);
  const stats = eventManager.getStatistics();
  $('salesBars').innerHTML = events.map((e) => `
    <div class="bar-row">
      <span>${esc(e.name)}</span>
      <span class="bar" aria-hidden="true"><i style="width:${Math.min(100, (e.soldTickets / e.maxTickets) * 100)}%"></i></span>
      <span>${e.soldTickets.toLocaleString()} <span class="muted">of ${e.maxTickets.toLocaleString()}</span></span>
    </div>`).join('') || '<p class="muted">Create an event to see its sales here.</p>';

  const best = events[0];
  const cells = [
    ['Best seller', best && best.soldTickets ? best.name : 'None yet'],
    ['Average per event', events.length ? `${Math.round(stats.ticketsSold / events.length).toLocaleString()} tickets` : '0 tickets'],
    ['Seats filled', stats.capacity ? `${Math.round((stats.ticketsSold / stats.capacity) * 100)}%` : '0%']
  ];
  $('reportStats').innerHTML = cells.map(([label, value]) => `<div class="stat"><dt>${label}</dt><dd style="font-size:var(--t-lg)">${esc(value)}</dd></div>`).join('');
}

// ---------- Settings ----------
function setupSettings() {
  document.querySelectorAll('[data-setting]').forEach((input) => {
    input.checked = store.settings()[input.dataset.setting];
    input.addEventListener('change', () => store.setSetting(input.dataset.setting, input.checked));
  });
}

// ---------- Tabs: click, or use the arrow keys ----------
function setupTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = (tab) => tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      select(next);
      next.focus();
    });
  });
}
