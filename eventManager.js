/**
 * Event Manager: the events shared by the student and admin pages.
 * Events live in localStorage, so they are saved per browser.
 */
class EventManager {
  constructor() {
    this.storageKey = 'unitickets-events-v2';
    this.seedOrRefresh();
  }

  static dateFromToday(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }

  // Sample events. `demoOffset` is days from today, so the samples never go out of date.
  static samples() {
    return [
      { id: 1, name: 'Tech Innovation Night', demoOffset: 6, time: '18:00', location: 'PFA Main Auditorium', description: 'Student builders show what they have been working on, with short talks and live demos.', price: 3000, maxTickets: 300, soldTickets: 145, category: 'academic', image: 'images/tech-innovation-night.png' },
      { id: 2, name: 'Literary & Arts Night', demoOffset: 9, time: '16:30', location: 'Law Auditorium', description: 'Poetry, storytelling and visual art from writers and artists on campus.', price: 1500, maxTickets: 200, soldTickets: 78, category: 'social', image: 'images/literary-arts-night.png' },
      { id: 3, name: 'Campus Live Concert', demoOffset: 14, time: '19:30', location: 'Sports Complex', description: 'Campus bands play live at the Sports Complex.', price: 5000, maxTickets: 500, soldTickets: 287, category: 'music', image: 'images/campus-live-concert.png' },
      { id: 4, name: 'Career & Internship Fair', demoOffset: 20, time: '10:00', location: 'PFA Main Auditorium', description: 'Meet employers, ask about internships and bring copies of your CV.', price: 0, maxTickets: 1000, soldTickets: 432, category: 'career', image: 'images/career-internship-fair.png' }
    ].map((e) => ({ ...e, date: EventManager.dateFromToday(e.demoOffset), status: 'active' }));
  }

  seedOrRefresh() {
    const stored = this.read(this.storageKey);
    if (!stored) {
      // First visit to this version. Keep events an admin created in the old one.
      const old = (this.read('unitickets-events') || []).filter((e) => e.createdAt);
      this.saveEvents([...EventManager.samples(), ...old.map((e) => ({ ...e, id: e.id + 100, image: (e.image || '').startsWith('data:') ? e.image : 'images/event-default.png' }))]);
      return;
    }
    // Move sample events forward once their date has passed.
    const today = EventManager.dateFromToday(0);
    let changed = false;
    stored.forEach((e) => {
      if (e.demoOffset && e.date < today) {
        e.date = EventManager.dateFromToday(e.demoOffset);
        changed = true;
      }
    });
    if (changed) this.saveEvents(stored);
  }

  read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  }

  getAllEvents() {
    return this.read(this.storageKey) || [];
  }

  isPast(event) {
    return event.date < EventManager.dateFromToday(0);
  }

  ticketsLeft(event) {
    return Math.max(0, event.maxTickets - event.soldTickets);
  }

  // What students see: on sale and not over, soonest first
  getActiveEvents() {
    return this.getAllEvents()
      .filter((e) => e.status === 'active' && !this.isPast(e))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  getEventById(id) {
    return this.getAllEvents().find((e) => e.id === Number(id));
  }

  // Throws when the browser is out of storage, so callers never report a save that failed.
  saveEvents(events) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(events));
    } catch (error) {
      if (window.logger) window.logger.error('Could not save events:', error);
      throw new Error('This browser is out of storage. Try a smaller flyer image.');
    }
    window.dispatchEvent(new CustomEvent('eventsUpdated'));
  }

  createEvent(data) {
    const events = this.getAllEvents();
    const event = {
      status: 'active',
      ...data,
      id: Math.max(0, ...events.map((e) => e.id)) + 1,
      soldTickets: 0,
      createdAt: new Date().toISOString()
    };
    this.saveEvents([...events, event]);
    return event;
  }

  updateEvent(id, data) {
    const events = this.getAllEvents();
    const index = events.findIndex((e) => e.id === Number(id));
    if (index === -1) return null;
    events[index] = { ...events[index], ...data, updatedAt: new Date().toISOString() };
    // A date chosen by an admin is final, so stop moving it
    if (data.date) delete events[index].demoOffset;
    this.saveEvents(events);
    return events[index];
  }

  deleteEvent(id) {
    this.saveEvents(this.getAllEvents().filter((e) => e.id !== Number(id)));
  }

  toggleEventStatus(id) {
    const event = this.getEventById(id);
    return event && this.updateEvent(id, { status: event.status === 'active' ? 'inactive' : 'active' });
  }

  getStatistics() {
    const events = this.getAllEvents();
    const sum = (fn) => events.reduce((total, e) => total + fn(e), 0);
    return {
      totalEvents: events.length,
      onSale: this.getActiveEvents().length,
      ticketsSold: sum((e) => e.soldTickets),
      capacity: sum((e) => e.maxTickets),
      revenue: sum((e) => e.soldTickets * e.price)
    };
  }

  searchEvents(query, category = '') {
    const q = query.trim().toLowerCase();
    return this.getActiveEvents().filter((e) =>
      (!category || e.category === category) &&
      [e.name, e.location, e.description, e.category].some((text) => (text || '').toLowerCase().includes(q))
    );
  }
}

const eventManager = new EventManager();
