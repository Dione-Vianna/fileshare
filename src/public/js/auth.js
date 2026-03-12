// ── PIN setup ──────────────────────────────────────────────────────────────
const PIN_LENGTH = 6;
const pinRow = document.getElementById('pin-row');

for (let i = 0; i < PIN_LENGTH; i++) {
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.inputMode = 'numeric';
  inp.maxLength = 1;
  inp.dataset.idx = i;
  inp.addEventListener('input', onPinInput);
  inp.addEventListener('keydown', onPinKeydown);
  inp.addEventListener('paste', onPinPaste);
  pinRow.appendChild(inp);
}

function pinInputs() { return [...pinRow.querySelectorAll('input')]; }
function getPin() { return pinInputs().map(i => i.value).join(''); }

function onPinInput(e) {
  const inp = e.target;
  const val = inp.value.replace(/\D/g, '');
  inp.value = val ? val[val.length - 1] : '';
  if (inp.value) {
    const next = pinRow.querySelector(`[data-idx="${+inp.dataset.idx + 1}"]`);
    if (next) next.focus();
  }
  clearLoginError();
}

function onPinKeydown(e) {
  if (e.key === 'Backspace' && !e.target.value) {
    const prev = pinRow.querySelector(`[data-idx="${+e.target.dataset.idx - 1}"]`);
    if (prev) { prev.value = ''; prev.focus(); }
  }
  if (e.key === 'Enter') doLogin();
}

function onPinPaste(e) {
  e.preventDefault();
  const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, PIN_LENGTH);
  pinInputs().forEach((inp, i) => inp.value = digits[i] || '');
  const last = pinRow.querySelector(`[data-idx="${Math.min(digits.length, PIN_LENGTH - 1)}"]`);
  if (last) last.focus();
}

// ── Auth ───────────────────────────────────────────────────────────────────
async function doLogin() {
  const pin = getPin();
  if (pin.length < PIN_LENGTH) { setLoginError('Preencha todos os dígitos'); return; }

  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });

  if (res.ok) {
    showApp();
  } else {
    setLoginError('PIN incorreto');
    pinInputs().forEach(i => i.value = '');
    pinInputs()[0].focus();
  }
}

async function doLogout() {
  await fetch('/api/logout', { method: 'POST' });
  showLogin();
}

function setLoginError(msg) { document.getElementById('login-error').textContent = msg; }
function clearLoginError()  { document.getElementById('login-error').textContent = ''; }

function showLogin() {
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('app-screen').style.display = 'none';
  pinInputs().forEach(i => i.value = '');
  setTimeout(() => pinInputs()[0].focus(), 50);
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'flex';
  currentPath = '';
  renderBreadcrumb();
  loadFiles();
}
