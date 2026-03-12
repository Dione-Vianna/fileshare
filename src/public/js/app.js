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

// ── Boot ───────────────────────────────────────────────────────────────────
(async () => {
  const res = await fetch('/api/me');
  if (res.ok) showApp();
  else showLogin();
})();

// ── Navigation state ────────────────────────────────────────────────────────
let currentPath = '';
let allFiles = [];

function navigateTo(dirPath) {
  currentPath = dirPath;
  loadFiles();
  renderBreadcrumb();
}

function navigateUp() {
  const parts = currentPath.split('/').filter(Boolean);
  parts.pop();
  navigateTo(parts.join('/'));
}

function renderBreadcrumb() {
  const container = document.getElementById('breadcrumb');
  const parts = currentPath.split('/').filter(Boolean);

  let html = `<span class="breadcrumb-item breadcrumb-link" onclick="navigateTo('')">Home</span>`;
  let accumulated = '';
  for (const part of parts) {
    accumulated += (accumulated ? '/' : '') + part;
    const pathForClick = accumulated;
    html += `<span class="breadcrumb-sep">/</span>`;
    html += `<span class="breadcrumb-item breadcrumb-link" onclick="navigateTo('${esc(pathForClick)}')">${esc(part)}</span>`;
  }
  container.innerHTML = html;

  // Show/hide back button and download-all button
  document.getElementById('btn-back').style.display = currentPath ? 'inline-flex' : 'none';
  document.getElementById('btn-download-all').style.display = currentPath ? 'inline-flex' : 'none';
}

// ── File list ──────────────────────────────────────────────────────────────

async function loadFiles() {
  const query = currentPath ? `?path=${encodeURIComponent(currentPath)}` : '';
  const res = await fetch(`/api/files${query}`);
  if (!res.ok) return;
  allFiles = await res.json();
  renderFiles();
}

function renderFiles() {
  const q = document.getElementById('search-input').value.toLowerCase();
  const list = q ? allFiles.filter(f => f.name.toLowerCase().includes(q)) : allFiles;
  const container = document.getElementById('file-list');

  if (!list.length) {
    const isInSubfolder = currentPath !== '';
    const emptyMsg = q
      ? 'Nenhum arquivo encontrado'
      : isInSubfolder ? 'Pasta vazia' : 'Nenhum arquivo enviado ainda';
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">🗂️</div>
        <p>${emptyMsg}</p>
      </div>`;
    return;
  }

  container.innerHTML = list.map(f => {
    if (f.type === 'directory') {
      return `
        <div class="file-card file-card-folder" onclick="navigateTo('${esc(f.saved)}')">
          <div class="file-icon">📁</div>
          <div class="file-info">
            <div class="file-name" title="${esc(f.name)}">${esc(f.name)}</div>
            <div class="file-meta">Pasta · ${formatDate(f.mtime)}</div>
          </div>
          <div class="file-actions">
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); downloadFolder('${esc(f.saved)}')" title="Baixar pasta como ZIP">⬇</button>
            <button class="btn btn-danger" onclick="event.stopPropagation(); deleteFile('${esc(f.saved)}')" title="Excluir">🗑</button>
          </div>
        </div>`;
    }
    return `
      <div class="file-card">
        <div class="file-icon">${fileIcon(f.name)}</div>
        <div class="file-info">
          <div class="file-name" title="${esc(f.name)}">${esc(f.name)}</div>
          <div class="file-meta">${formatSize(f.size)} · ${formatDate(f.mtime)}</div>
        </div>
        <div class="file-actions">
          <a class="btn btn-ghost" href="/api/download/${encodeURIComponent(f.saved)}" title="Download">⬇</a>
          <button class="btn btn-danger" onclick="deleteFile('${esc(f.saved)}')" title="Excluir">🗑</button>
        </div>
      </div>`;
  }).join('');
}

async function deleteFile(saved) {
  const item = allFiles.find(f => f.saved === saved);
  const isDir = item?.type === 'directory';
  const msg = isDir ? 'Excluir esta pasta e todo seu conteúdo?' : 'Excluir este arquivo?';
  if (!confirm(msg)) return;
  const res = await fetch(`/api/files/${encodeURIComponent(saved)}`, { method: 'DELETE' });
  if (res.ok) {
    allFiles = allFiles.filter(f => f.saved !== saved);
    renderFiles();
    toast(isDir ? 'Pasta excluída' : 'Arquivo excluído', 'success');
  } else {
    toast('Erro ao excluir', 'error');
  }
}

// ── Folder download ─────────────────────────────────────────────────────────
function downloadFolder(folderPath) {
  toast('Preparando download…', 'success');
  window.location.href = `/api/download-folder?path=${encodeURIComponent(folderPath)}`;
}

function downloadCurrentFolder() {
  if (!currentPath) return;
  downloadFolder(currentPath);
}

// ── New folder ──────────────────────────────────────────────────────────────
function openNewFolderModal() {
  const modal = document.getElementById('new-folder-modal');
  const input = document.getElementById('new-folder-input');
  const error = document.getElementById('new-folder-error');
  input.value = '';
  error.textContent = '';
  modal.style.display = 'flex';
  setTimeout(() => input.focus(), 50);
}

function closeNewFolderModal() {
  document.getElementById('new-folder-modal').style.display = 'none';
}

async function createFolder() {
  const input = document.getElementById('new-folder-input');
  const error = document.getElementById('new-folder-error');
  const name = input.value.trim();

  if (!name) { error.textContent = 'Digite um nome para a pasta'; return; }
  if (/[<>:"|?*\0]/.test(name) || name.includes('..') || name.includes('/') || name.includes('\\')) {
    error.textContent = 'Nome inválido (evite caracteres especiais)';
    return;
  }
  if (name.startsWith('.')) { error.textContent = 'Nome não pode começar com ponto'; return; }

  const folderPath = currentPath ? `${currentPath}/${name}` : name;
  const res = await fetch('/api/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: folderPath }),
  });

  if (res.ok) {
    closeNewFolderModal();
    loadFiles();
    toast('Pasta criada', 'success');
  } else {
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      error.textContent = 'Já existe uma pasta com esse nome';
    } else {
      error.textContent = data.error || 'Erro ao criar pasta';
    }
  }
}

// ── Upload ─────────────────────────────────────────────────────────────────
const dropZone    = document.getElementById('drop-zone');
const fileInput   = document.getElementById('file-input');
const folderInput = document.getElementById('folder-input');
const btnFolder   = document.getElementById('btn-upload-folder');

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', async e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');

  // Try to detect folders via webkitGetAsEntry
  const items = e.dataTransfer.items;
  if (items && items.length) {
    const entries = [];
    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry && items[i].webkitGetAsEntry();
      if (entry) entries.push(entry);
    }

    // Check if any entry is a directory
    const hasDir = entries.some(e => e.isDirectory);
    if (hasDir) {
      const filesWithPaths = await readEntriesRecursively(entries);
      if (filesWithPaths.length) {
        uploadFilesWithPaths(filesWithPaths);
      } else {
        toast('Pasta vazia', 'error');
      }
      return;
    }
  }

  // Fallback: regular file upload
  uploadFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', () => {
  if (fileInput.files.length) uploadFiles(fileInput.files);
});

// Folder upload via button click
btnFolder.addEventListener('click', e => {
  e.preventDefault();
  e.stopPropagation();
  folderInput.click();
});

folderInput.addEventListener('change', () => {
  if (!folderInput.files.length) return;
  const filesWithPaths = [];
  for (const file of folderInput.files) {
    // webkitRelativePath is like "folderName/sub/file.txt"
    filesWithPaths.push({ file, relativePath: file.webkitRelativePath || file.name });
  }
  uploadFilesWithPaths(filesWithPaths);
  folderInput.value = '';
});

/**
 * Recursively read all files from FileSystemEntry objects (drag-and-drop).
 * Returns array of { file: File, relativePath: string }
 */
async function readEntriesRecursively(entries) {
  const results = [];

  async function processEntry(entry, pathPrefix) {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      results.push({ file, relativePath: pathPrefix + entry.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
        for (const child of batch) {
          await processEntry(child, pathPrefix + entry.name + '/');
        }
      } while (batch.length > 0);
    }
  }

  for (const entry of entries) {
    await processEntry(entry, '');
  }
  return results;
}

/**
 * Upload files preserving their relative paths (folder upload).
 * Sends relativePaths[] and basePath alongside the files.
 */
function uploadFilesWithPaths(filesWithPaths) {
  if (!filesWithPaths.length) return;
  const form = new FormData();

  // Add basePath (current directory the user is browsing)
  if (currentPath) {
    form.append('basePath', currentPath);
  }

  // Add each file and its relative path
  for (const { file, relativePath } of filesWithPaths) {
    form.append('files', file);
    form.append('relativePaths', relativePath);
  }

  const totalFiles = filesWithPaths.length;
  sendUpload(form, `Enviando ${totalFiles} arquivo${totalFiles > 1 ? 's' : ''}…`);
}

/**
 * Upload regular files (no folder structure).
 */
function uploadFiles(files) {
  if (!files.length) return;
  const form = new FormData();

  // Include basePath so files go to the current directory
  if (currentPath) {
    form.append('basePath', currentPath);
  }

  [...files].forEach(f => form.append('files', f));
  sendUpload(form, 'Enviando…');
}

/**
 * Common upload sender with XHR progress.
 */
function sendUpload(form, label) {
  const wrap = document.getElementById('upload-progress-wrap');
  const fill = document.getElementById('progress-fill');
  const pct  = document.getElementById('progress-pct');
  const text = document.getElementById('progress-text');

  wrap.style.display = 'flex';
  fill.style.width = '0%';
  pct.textContent = '0%';
  text.textContent = label;

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/upload');

  xhr.upload.onprogress = e => {
    if (e.lengthComputable) {
      const p = Math.round(e.loaded / e.total * 100);
      fill.style.width = p + '%';
      pct.textContent = p + '%';
    }
  };

  xhr.onload = () => {
    if (xhr.status === 200) {
      toast('Upload concluído!', 'success');
      loadFiles();
    } else if (xhr.status === 401) {
      showLogin();
    } else {
      toast('Erro no upload', 'error');
    }
    setTimeout(() => { wrap.style.display = 'none'; }, 1200);
    fileInput.value = '';
  };

  xhr.onerror = () => { toast('Erro de rede', 'error'); wrap.style.display = 'none'; };
  xhr.send(form);
}

// ── Helpers ────────────────────────────────────────────────────────────────
function esc(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
}

function formatDate(iso) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function fileIcon(name) {
  const ext = name.split('.').pop().toLowerCase();
  const map = {
    // Images
    jpg:'🖼️', jpeg:'🖼️', png:'🖼️', gif:'🖼️', webp:'🖼️', svg:'🖼️', bmp:'🖼️', ico:'🖼️',
    // Video
    mp4:'🎬', mkv:'🎬', avi:'🎬', mov:'🎬', webm:'🎬', flv:'🎬',
    // Audio
    mp3:'🎵', wav:'🎵', ogg:'🎵', flac:'🎵', aac:'🎵', m4a:'🎵',
    // Docs
    pdf:'📄', doc:'📝', docx:'📝', xls:'📊', xlsx:'📊', ppt:'📋', pptx:'📋',
    txt:'📃', md:'📃', csv:'📊',
    // Archives
    zip:'🗜️', rar:'🗜️', '7z':'🗜️', tar:'🗜️', gz:'🗜️', bz2:'🗜️',
    // Code
    js:'💻', ts:'💻', py:'💻', java:'💻', cpp:'💻', c:'💻', cs:'💻',
    html:'💻', css:'💻', json:'💻', xml:'💻', sh:'💻', yml:'💻', yaml:'💻',
    // Other
    iso:'💿', dmg:'💿', exe:'⚙️', apk:'📱',
  };
  return map[ext] || '📄';
}

let toastTimer;
function toast(msg, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  clearTimeout(toastTimer);

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = (type === 'success' ? '✅ ' : '❌ ') + msg;
  document.body.appendChild(el);
  toastTimer = setTimeout(() => el.remove(), 3000);
}
