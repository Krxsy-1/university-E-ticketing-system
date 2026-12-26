/**
 * Theme. Load this in <head> so dark mode is applied before the page paints.
 * Any element with [data-theme-toggle] switches the theme: a button or a checkbox.
 */
(function () {
  const KEY = 'unitickets-theme';
  const root = document.documentElement;

  function saved() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  function apply(theme) {
    const dark = theme === 'dark';
    root.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#10111d' : '#f3f4f9';
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => {
      if (el.type === 'checkbox') {
        el.checked = dark;
      } else {
        el.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        if (window.icon) el.innerHTML = window.icon(dark ? 'sun' : 'moon');
      }
    });
  }

  function set(theme) {
    try { localStorage.setItem(KEY, theme); } catch { /* the theme still applies to this page */ }
    apply(theme);
  }

  apply(saved());

  document.addEventListener('DOMContentLoaded', () => {
    apply(saved());
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => {
      el.addEventListener(el.type === 'checkbox' ? 'change' : 'click', () => {
        set(root.classList.contains('dark') ? 'light' : 'dark');
      });
    });
  });

  // Keep other open tabs in step
  window.addEventListener('storage', (e) => { if (e.key === KEY) apply(e.newValue); });
})();
