/**
 * Store: accounts, session, wallet, tickets, notifications and settings.
 * This is a front-end demo. Everything is saved in the visitor's own browser.
 * Load after eventManager.js.
 */
const store = (function () {
  const KEYS = {
    accounts: 'unitickets-accounts',
    session: 'unitickets-session',
    purchases: 'unitickets-purchases',
    notes: 'unitickets-notifications',
    settings: 'unitickets-settings',
    wallet: (id) => `unitickets-wallet-${id}`
  };

  const DEMO = { id: '201109012', name: 'Kristen Osheku', email: 'kristen@university.edu', password: 'demo1234' };
  const ADMIN = { email: 'admin@university.edu', password: 'admin1234' };

  function read(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('storeUpdated', { detail: { key } }));
  }

  // ---------- Formatting ----------
  const naira = (n) => (n === 0 ? 'Free' : amount(n));
  const amount = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`;

  function day(iso, options = { weekday: 'short', day: 'numeric', month: 'short' }) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return y ? new Date(y, m - 1, d).toLocaleDateString('en-GB', options) : '';
  }

  function time(hhmm) {
    const [h, m] = String(hhmm).split(':').map(Number);
    if (Number.isNaN(h)) return '';
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  }

  const stamp = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

  // Always use this for text that came from a person before putting it in HTML
  const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Accounts ----------
  // Hashed so passwords are not left readable in storage. Real accounts need a server.
  async function hash(password, salt) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + password));
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const accounts = () => read(KEYS.accounts, []);
  const findAccount = (id) => (id === DEMO.id ? DEMO : accounts().find((a) => a.id === id));

  async function register({ id, name, email, password }) {
    if (findAccount(id)) return { field: 'regId', error: 'This student ID already has an account. Log in instead.' };
    const salt = crypto.randomUUID();
    write(KEYS.accounts, [...accounts(), { id, name, email, salt, hash: await hash(password, salt) }]);
    notify(id, 'Your account is ready', 'Top up your wallet or pay by demo card to get your first ticket.');
    return { ok: true };
  }

  async function login(id, password) {
    const account = findAccount(id);
    const ok = account && (account === DEMO ? password === DEMO.password : (await hash(password, account.salt)) === account.hash);
    if (ok) {
      write(KEYS.session, { role: 'student', id });
      if (account === DEMO) seedDemo();
    }
    return Boolean(ok);
  }

  function loginAdmin(email, password) {
    const ok = email.toLowerCase() === ADMIN.email && password === ADMIN.password;
    if (ok) write(KEYS.session, { role: 'admin' });
    return ok;
  }

  async function resetPassword(id, email, password) {
    if (id === DEMO.id) return { field: 'resetId', error: 'The demo account password is fixed: demo1234.' };
    const list = accounts();
    const account = list.find((a) => a.id === id && a.email.toLowerCase() === email.toLowerCase());
    if (!account) return { field: 'resetEmail', error: 'No account in this browser matches that ID and email.' };
    account.salt = crypto.randomUUID();
    account.hash = await hash(password, account.salt);
    write(KEYS.accounts, list);
    return { ok: true };
  }

  function currentStudent() {
    const session = read(KEYS.session, null);
    const account = session && session.role === 'student' && findAccount(session.id);
    return account ? { id: account.id, name: account.name, email: account.email } : null;
  }

  const isAdmin = () => (read(KEYS.session, null) || {}).role === 'admin';

  function logout() {
    localStorage.removeItem(KEYS.session);
    window.location.href = 'index.html';
  }

  // ---------- Wallet ----------
  const wallet = (id) => read(KEYS.wallet(id), { balance: 0, auto: false, log: [] });

  function moveMoney(id, value, label) {
    const w = wallet(id);
    w.balance += value;
    w.log.unshift({ label, value, at: new Date().toISOString() });
    write(KEYS.wallet(id), w);
  }

  function topUp(id, value) {
    moveMoney(id, value, 'Top up');
    notify(id, 'Wallet topped up', `${amount(value)} added. Your balance is ${amount(wallet(id).balance)}.`);
  }

  const setAutoTopUp = (id, auto) => write(KEYS.wallet(id), { ...wallet(id), auto });

  // ---------- Notifications ----------
  function notify(to, title, text) {
    const notes = read(KEYS.notes, []);
    notes.unshift({ to, title, text, at: new Date().toISOString(), readBy: [] });
    write(KEYS.notes, notes.slice(0, 100));
  }

  const notifications = (id) => read(KEYS.notes, []).filter((n) => n.to === id || n.to === 'everyone');
  const unread = (id) => notifications(id).filter((n) => !n.readBy.includes(id)).length;

  function markRead(id) {
    if (!unread(id)) return;
    write(KEYS.notes, read(KEYS.notes, []).map((n) =>
      (n.to === id || n.to === 'everyone') && !n.readBy.includes(id) ? { ...n, readBy: [...n.readBy, id] } : n));
  }

  // ---------- Tickets ----------
  // Tickets from the old version were saved without an event date, so they are skipped.
  const purchases = () => read(KEYS.purchases, []).filter((p) => p.eventDate);

  // Show the event's current details, or the ones saved on the ticket if the event was deleted
  function withEvent(purchase) {
    const event = eventManager.getEventById(purchase.eventId);
    return event
      ? { ...purchase, title: event.name, eventDate: event.date, eventTime: event.time, location: event.location }
      : purchase;
  }

  const ticketsFor = (id) => purchases().filter((p) => p.accountId === id).map(withEvent)
    .sort((a, b) => (a.eventDate + a.eventTime).localeCompare(b.eventDate + b.eventTime));

  const ticketById = (ref, accountId) => ticketsFor(accountId).find((p) => p.id === ref);

  function buy({ student, eventId, quantity, method, buyer, matric, dept, email }) {
    const event = eventManager.getEventById(eventId);
    if (!event || event.status !== 'active' || eventManager.isPast(event)) return { error: 'This event is no longer on sale.' };
    const left = eventManager.ticketsLeft(event);
    if (quantity > left) return { error: left ? `Only ${left} left. Lower the quantity to continue.` : 'This event has sold out.' };

    const total = event.price * quantity;
    const w = wallet(student.id);
    const short = total - w.balance;
    if (method === 'wallet' && short > 0 && !w.auto) return { error: `Your wallet is ${amount(short)} short.` };

    const purchase = {
      id: `UT-${Date.now().toString(36).slice(-6).toUpperCase()}`,
      accountId: student.id,
      eventId: event.id,
      title: event.name,
      eventDate: event.date,
      eventTime: event.time,
      location: event.location,
      quantity,
      total,
      method: total === 0 ? 'free' : method,
      buyer, matric, dept, email,
      date: new Date().toISOString()
    };
    write(KEYS.purchases, [...read(KEYS.purchases, []), purchase]);
    eventManager.updateEvent(event.id, { soldTickets: event.soldTickets + quantity });
    if (method === 'wallet' && total > 0) {
      if (short > 0) moveMoney(student.id, short, 'Auto top up');
      moveMoney(student.id, -total, event.name);
    }
    notify(student.id, `Ticket confirmed: ${event.name}`, `${quantity} ${quantity === 1 ? 'ticket' : 'tickets'} for ${day(event.date)} at ${time(event.time)}. Order ${purchase.id}.`);
    return { ok: true, purchase };
  }

  function updatePurchase(ref, data) {
    write(KEYS.purchases, read(KEYS.purchases, []).map((p) => (p.id === ref ? { ...p, ...data } : p)));
  }

  // ---------- Settings ----------
  const settings = () => ({ emailTickets: true, approval: false, ...read(KEYS.settings, {}) });
  const setSetting = (name, value) => write(KEYS.settings, { ...settings(), [name]: value });

  // ---------- Sample data for the demo student ----------
  function seedDemo() {
    if (read(KEYS.wallet(DEMO.id), null)) return;
    const person = { accountId: DEMO.id, buyer: DEMO.name, matric: DEMO.id, dept: 'Computer Science', email: DEMO.email, method: 'card' };
    const now = new Date().toISOString();
    const past = (id, title, days, eventTime, location, total) =>
      ({ ...person, id, eventId: null, title, eventDate: EventManager.dateFromToday(-days), eventTime, location, quantity: 1, total, date: now });
    const sample = (id, eventId) => {
      const e = EventManager.samples().find((s) => s.id === eventId);
      return { ...person, id, eventId, title: e.name, eventDate: e.date, eventTime: e.time, location: e.location, quantity: 1, total: e.price, method: e.price ? 'card' : 'free', date: now };
    };
    write(KEYS.purchases, [
      ...read(KEYS.purchases, []),
      past('UT-DEMO01', 'Freshers Welcome', 48, '17:00', 'Sports Complex', 1000),
      past('UT-DEMO02', 'Inter-faculty Debate', 23, '14:00', 'Law Auditorium', 0),
      sample('UT-DEMO03', 2),
      sample('UT-DEMO04', 4)
    ]);
    write(KEYS.wallet(DEMO.id), { balance: 2500, auto: false, log: [{ label: 'Top up', value: 2500, at: now }] });
    notify(DEMO.id, 'You have two events coming up', 'Literary & Arts Night and the Career & Internship Fair are in My tickets.');
  }

  return {
    DEMO, naira, amount, day, time, stamp, esc,
    register, login, loginAdmin, resetPassword, currentStudent, isAdmin, logout,
    wallet, topUp, setAutoTopUp,
    notify, notifications, unread, markRead,
    purchases, withEvent, ticketsFor, ticketById, buy, updatePurchase,
    settings, setSetting
  };
})();
