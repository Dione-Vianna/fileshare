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
