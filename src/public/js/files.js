// ── File list ──────────────────────────────────────────────────────────────
let allFiles = [];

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
