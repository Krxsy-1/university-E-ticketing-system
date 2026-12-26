// Login page: log in, register and reset password
const $ = (id) => document.getElementById(id);

let mode = 'student';

function setMode(next) {
  mode = next;
  const student = mode === 'student';
  $('studentFields').hidden = !student;
  $('adminFields').hidden = student;
  $('studentModeBtn').setAttribute('aria-pressed', student);
  $('adminModeBtn').setAttribute('aria-pressed', !student);
  $('loginSubtitle').textContent = student
    ? 'Use your student ID to open your dashboard.'
    : 'Use the admin email to manage events.';
  $('demoNote').innerHTML = student
    ? 'Demo login: ID <strong>201109012</strong>, password <strong>demo1234</strong>'
    : 'Demo login: <strong>admin@university.edu</strong>, password <strong>admin1234</strong>';
}

$('studentModeBtn').addEventListener('click', () => setMode('student'));
$('adminModeBtn').addEventListener('click', () => setMode('admin'));

function showPanel(register) {
  $('registerPanel').hidden = !register;
  $('loginPanel').hidden = register;
  $('leftTitle').textContent = register ? 'Join UniTickets' : 'Hello, welcome';
  $('leftText').textContent = register ? 'Already have an account?' : 'Don’t have an account yet?';
  $('switchBtn').textContent = register ? 'Log in' : 'Register';
}

$('switchBtn').addEventListener('click', () => {
  const register = $('registerPanel').hidden;
  showPanel(register);
  $(register ? 'regName' : 'studentId').focus();
});

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validateForm(e.target)) return;
  const button = $('loginButton');
  setBusy(button, 'Logging in...');

  const student = mode === 'student';
  const ok = student
    ? await store.login($('studentId').value.trim(), $('password').value)
    : store.loginAdmin($('adminEmail').value.trim(), $('adminPassword').value);

  if (ok) {
    window.location.href = student ? 'dashboard.html' : 'administrator.html';
    return;
  }
  setBusy(button);
  const field = $(student ? 'password' : 'adminPassword');
  setFieldError(field, student ? 'That ID and password don’t match.' : 'That email and password don’t match.');
  field.focus();
});

$('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validateForm(e.target)) return;
  const id = $('regId').value.trim();
  const password = $('regPassword').value;
  const result = await store.register({ id, name: $('regName').value.trim(), email: $('regEmail').value.trim(), password });
  if (result.error) {
    setFieldError($(result.field), result.error);
    $(result.field).focus();
    return;
  }
  await store.login(id, password);
  window.location.href = 'dashboard.html';
});

$('forgotBtn').addEventListener('click', () => $('resetDialog').showModal());

$('resetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validateForm(e.target)) return;
  const id = $('resetId').value.trim();
  const result = await store.resetPassword(id, $('resetEmail').value.trim(), $('resetPassword').value);
  if (result.error) {
    setFieldError($(result.field), result.error);
    $(result.field).focus();
    return;
  }
  e.target.reset();
  $('resetDialog').close();
  $('studentId').value = id;
  $('password').value = '';
  $('password').focus();
  showSuccess('Password changed', 'Log in with your new password.');
});

// Coming back with the browser's back button can restore a stuck "Logging in..." button
window.addEventListener('pageshow', (e) => { if (e.persisted) setBusy($('loginButton')); });
