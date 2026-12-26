// Toast messages, plus the inline form errors used on every page
(function () {
  const icons = { success: 'check', error: 'alert', warning: 'warn', info: 'info' };

  function showToast(title, message = '', type = 'info', duration = 5000) {
    let box = document.getElementById('toastContainer');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toastContainer';
      document.body.appendChild(box);
    }
    box.className = 'toast-container';
    box.setAttribute('role', 'status');
    // An open <dialog> covers everything outside it, so show the toast inside it
    (document.querySelector('dialog[open]') || document.body).appendChild(box);

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `${icon(icons[type])}<div class="toast-content"><p class="toast-title"></p><p class="toast-message"></p></div>
      <button type="button" class="icon-btn" aria-label="Close message">${icon('x')}</button>`;
    toast.querySelector('.toast-title').textContent = title;
    toast.querySelector('.toast-message').textContent = message;
    box.appendChild(toast);

    const close = () => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 200);
    };
    toast.querySelector('button').addEventListener('click', close);
    if (duration) setTimeout(close, duration);
  }

  window.showSuccess = (t, m) => showToast(t, m, 'success');
  window.showError = (t, m) => showToast(t, m, 'error', 7000);
  window.showWarning = (t, m) => showToast(t, m, 'warning');
  window.showInfo = (t, m) => showToast(t, m, 'info');

  // ---------- Form errors ----------
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  window.setFieldError = function (input, message) {
    const id = `${input.id}Error`;
    let note = document.getElementById(id);
    if (!note) {
      note = document.createElement('p');
      note.id = id;
      note.className = 'field-error';
      (input.closest('.input-wrapper') || input).insertAdjacentElement('afterend', note);
    }
    note.textContent = message || '';
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) input.setAttribute('aria-describedby', id); else input.removeAttribute('aria-describedby');
  };

  function check(input) {
    const value = input.value.trim();
    let message = '';
    if (input.required && !value) message = input.dataset.missing || 'Fill this in to continue.';
    else if (value && input.type === 'email' && !isEmail(value)) message = 'Use an email like name@university.edu.';
    else if (value && input.minLength > 0 && value.length < input.minLength) message = `Use at least ${input.minLength} characters.`;
    else if (value && input.type === 'number' && input.min !== '' && Number(value) < Number(input.min)) message = `Enter ${input.min} or more.`;
    setFieldError(input, message);
    return !message;
  }

  // Returns true when every visible field is fine, otherwise moves to the first problem
  window.validateForm = function (form) {
    const bad = [...form.querySelectorAll('input, select, textarea')]
      .filter((el) => el.offsetParent !== null && !check(el));
    if (bad.length) bad[0].focus();
    return !bad.length;
  };

  // Check a field when leaving it, and clear its error as soon as it is fixed
  document.addEventListener('focusout', (e) => {
    if (e.target.matches('form[novalidate] :is(input, select, textarea)') && e.target.value.trim()) check(e.target);
  });
  document.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') check(e.target);
  });

  window.setBusy = function (button, label) {
    if (label) {
      button.style.minWidth = `${button.offsetWidth}px`;
      button.dataset.label = button.innerHTML;
      button.textContent = label;
      button.disabled = true;
    } else if (button.dataset.label) {
      button.innerHTML = button.dataset.label;
      button.disabled = false;
    }
  };

  // Close buttons and backdrop clicks for every <dialog>
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
    else if (e.target.nodeName === 'DIALOG') e.target.close();
  });
})();
