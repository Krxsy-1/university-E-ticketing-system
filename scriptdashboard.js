// Student dashboard
const $ = (id) => document.getElementById(id);
const { esc, naira, amount, day, time } = store;
const student = store.currentStudent();

if (!student) window.location.replace('index.html');
else start();

function start() {
  const firstName = student.name.split(' ')[0];
  $('greeting').textContent = `Hello, ${firstName}`;
  $('profileName').textContent = firstName;
  $('avatar').textContent = firstName[0].toUpperCase();
  $('logoutBtn').addEventListener('click', store.logout);

  setupViews();
  setupSearch('searchInput', renderHome);
  setupSearch('allSearch', renderAll);
  $('categoryFilter').addEventListener('change', renderAll);
  setupWallet();

  document.addEventListener('click', (e) => {
    const details = e.target.closest('[data-details]');
    if (details) openEvent(details.dataset.details);
  });

  renderAllViews();
  // Changes made in this tab, or by an admin in another tab
  ['eventsUpdated', 'storeUpdated', 'storage'].forEach((name) => window.addEventListener(name, renderAllViews));
}

function renderAllViews() {
  renderHome();
  renderAll();
  renderTickets();
  renderWallet();
  renderNotes();
}

// ---------- Views (#dashboard, #tickets, #events, #notifications) ----------
function setupViews() {
  const links = $('navLinks');
  const menuBtn = $('menuBtn');

  function setMenu(open) {
    links.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
  }

  function show() {
    const views = [...document.querySelectorAll('[data-view]')];
    const wanted = location.hash.slice(1);
    const name = views.some((v) => v.dataset.view === wanted) ? wanted : 'dashboard';
    views.forEach((v) => { v.hidden = v.dataset.view !== name; });
    $('miniPanel').hidden = name === 'tickets'; // the full list is already on screen
    links.querySelectorAll('a').forEach((a) => {
      if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = `${{ dashboard: 'Dashboard', tickets: 'My tickets', events: 'Events', notifications: 'Notifications' }[name]} | UniTickets`;
    if (name === 'notifications') {
      renderNotes();
      store.markRead(student.id);
    }
    setMenu(false);
    window.scrollTo(0, 0);
  }

  menuBtn.addEventListener('click', () => setMenu(!links.classList.contains('open')));
  document.addEventListener('click', (e) => { if (!e.target.closest('.navbar')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  window.addEventListener('hashchange', show);
  show();
}

// ---------- Events ----------
function eventCard(event) {
  const left = eventManager.ticketsLeft(event);
  return `
    <article class="event-card">
      <img src="${esc(event.image)}" alt="" width="640" height="360" loading="lazy">
      <div class="event-body">
        <p class="event-when">${day(event.date)}, ${time(event.time)}</p>
        <h3>${esc(event.name)}</h3>
        <ul>
          <li class="with-icon">${icon('pin')}${esc(event.location)}</li>
          <li class="with-icon">${icon('users')}${event.soldTickets.toLocaleString()} going, ${left ? `${left.toLocaleString()} left` : 'none left'}</li>
        </ul>
        <div class="event-footer">
          <span class="price">${naira(event.price)}</span>
          <div class="event-actions">
            <button type="button" class="btn btn-ghost" data-details="${event.id}" aria-label="Details for ${esc(event.name)}">Details</button>
            ${buyLink(event)}
          </div>
        </div>
      </div>
    </article>`;
}

function buyLink(event) {
  return eventManager.ticketsLeft(event)
    ? `<a class="btn btn-primary" href="buyTicket.html?event=${event.id}" aria-label="${event.price ? 'Buy ticket' : 'Get ticket'} for ${esc(event.name)}">${event.price ? 'Buy ticket' : 'Get ticket'}</a>`
    : '<button type="button" class="btn btn-primary" disabled>Sold out</button>';
}

function renderGrid(gridId, countId, query, category) {
  const events = eventManager.searchEvents(query, category);
  const filtered = Boolean(query || category);
  const count = `${events.length} ${events.length === 1 ? 'event' : 'events'}`;
  $(countId).textContent = filtered ? `${count} found` : `${count} on sale`;
  $(gridId).innerHTML = events.map(eventCard).join('') || (filtered
    ? '<div class="card empty"><h3>No matching events</h3><p>Try a shorter word, or a different venue.</p></div>'
    : '<div class="card empty"><h3>Nothing on sale right now</h3><p>New events show up here as soon as they are added.</p></div>');
}

function renderHome() {
  renderGrid('homeGrid', 'eventsCount', $('searchInput').value.trim(), '');
}

function renderAll() {
  renderGrid('allGrid', 'allCount', $('allSearch').value.trim(), $('categoryFilter').value);
}

function setupSearch(id, render) {
  const input = $(id);
  const clear = input.parentElement.querySelector('button');
  input.addEventListener('input', () => {
    clear.hidden = !input.value;
    render();
  });
  clear.addEventListener('click', () => {
    input.value = '';
    clear.hidden = true;
    render();
    input.focus();
  });
}

function openEvent(id) {
  const event = eventManager.getEventById(id);
  if (!event) return;
  $('eventDialog').innerHTML = `
    <div class="dialog-head">
      <h2 id="eventDialogTitle">${esc(event.name)}</h2>
      <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
    </div>
    <img class="dialog-flyer" src="${esc(event.image)}" alt="" width="640" height="360">
    <p>${esc(event.description)}</p>
    <ul class="muted" style="margin-top:12px">
      <li class="with-icon">${icon('calendar')}${day(event.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time(event.time)}</li>
      <li class="with-icon">${icon('pin')}${esc(event.location)}</li>
      <li class="with-icon">${icon('ticket')}${naira(event.price)}, ${eventManager.ticketsLeft(event).toLocaleString()} left</li>
    </ul>
    <div class="dialog-actions">${buyLink(event)}</div>`;
  $('eventDialog').showModal();
}

// ---------- Tickets ----------
function ticketRow(t, past) {
  return `
    <article class="ticket${past ? ' past' : ''}">
      <div class="ticket-main">
        <h3>${esc(t.title)}</h3>
        <ul>
          <li class="with-icon">${icon('calendar')}${day(t.eventDate)}, ${time(t.eventTime)}</li>
          <li class="with-icon">${icon('pin')}${esc(t.location)}</li>
        </ul>
      </div>
      <div class="ticket-stub">
        <p><span class="ticket-code">${esc(t.id)}</span><br><span class="small muted">${t.quantity} ${t.quantity === 1 ? 'ticket' : 'tickets'}</span></p>
        ${past ? '' : `<a class="btn btn-ghost" href="ticket.html?id=${encodeURIComponent(t.id)}" aria-label="View ticket for ${esc(t.title)}">View ticket</a>`}
      </div>
    </article>`;
}

function renderTickets() {
  const today = EventManager.dateFromToday(0);
  const all = store.ticketsFor(student.id);
  const upcoming = all.filter((t) => t.eventDate >= today);
  const past = all.filter((t) => t.eventDate < today).reverse();

  $('statAttended').textContent = past.length;
  $('statTickets').textContent = all.reduce((sum, t) => sum + t.quantity, 0);
  $('heroText').textContent = upcoming.length
    ? `Next up: ${upcoming[0].title}, ${day(upcoming[0].eventDate)} at ${time(upcoming[0].eventTime)}.`
    : 'You have no tickets yet. Pick an event below.';

  $('ticketsView').innerHTML = `
    <div class="ticket-list">${upcoming.map((t) => ticketRow(t)).join('') ||
      '<div class="card empty"><h3>No upcoming tickets</h3><p>Tickets you buy are kept here.</p><a class="btn btn-primary" href="#events">See events</a></div>'}</div>
    ${past.length ? `<header class="section-header"><h2>Past events</h2></header><div class="ticket-list">${past.map((t) => ticketRow(t, true)).join('')}</div>` : ''}`;

  $('miniTickets').innerHTML = upcoming.slice(0, 3).map((t) => `
    <a href="ticket.html?id=${encodeURIComponent(t.id)}">
      <strong>${esc(t.title)}</strong>
      <span class="small muted">${day(t.eventDate)}, ${time(t.eventTime)}<br>${esc(t.location)}</span>
    </a>`).join('') || '<p class="muted">Tickets you buy show up here.</p>';
}

// ---------- Wallet ----------
function renderWallet() {
  const wallet = store.wallet(student.id);
  $('statWallet').textContent = amount(wallet.balance);
  $('walletBalance').textContent = amount(wallet.balance);
  $('autoTopUp').checked = wallet.auto;
}

function setupWallet() {
  const input = $('topUpAmount');

  $('topUpBtn').addEventListener('click', () => {
    $('topUpForm').reset();
    setFieldError(input, '');
    $('topUpDialog').showModal();
  });

  document.querySelectorAll('[data-amount]').forEach((button) => button.addEventListener('click', () => {
    input.value = button.dataset.amount;
    setFieldError(input, '');
  }));

  $('topUpForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateForm(e.target)) return;
    const value = Number(input.value);
    if (!Number.isInteger(value) || value > 100000) {
      setFieldError(input, 'Enter a whole amount up to ₦100,000.');
      return;
    }
    store.topUp(student.id, value);
    $('topUpDialog').close();
    showSuccess(`${amount(value)} added`, `Your balance is ${amount(store.wallet(student.id).balance)}.`);
  });

  $('historyBtn').addEventListener('click', () => {
    $('historyList').innerHTML = store.wallet(student.id).log.map((item) => `
      <li>
        <span>${esc(item.label)}<br><span class="small muted">${store.stamp(item.at)}</span></span>
        <span class="num">${item.value > 0 ? '+' : '−'}${amount(Math.abs(item.value))}</span>
      </li>`).join('') || '<li class="muted">No activity yet. Top up to get started.</li>';
    $('historyDialog').showModal();
  });

  $('autoTopUp').addEventListener('change', (e) => store.setAutoTopUp(student.id, e.target.checked));
}

// ---------- Notifications ----------
function renderNotes() {
  const unread = store.unread(student.id);
  $('unreadCount').hidden = !unread;
  $('unreadCount').textContent = unread;
  $('notesList').innerHTML = store.notifications(student.id).map((n) => `
    <li><strong>${esc(n.title)}</strong><span class="small muted">${store.stamp(n.at)}</span><p>${esc(n.text)}</p></li>`).join('')
    || '<li class="muted">Nothing yet. Ticket confirmations and new events show up here.</li>';
}
