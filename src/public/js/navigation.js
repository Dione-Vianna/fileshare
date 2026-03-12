// ── Navigation state ────────────────────────────────────────────────────────
let currentPath = '';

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
