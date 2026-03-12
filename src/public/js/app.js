// ── Boot ───────────────────────────────────────────────────────────────────
// All modules are loaded via script tags in index.html:
//   helpers.js    → esc, formatSize, formatDate, fileIcon, toast
//   auth.js       → PIN input, doLogin, doLogout, showLogin, showApp
//   navigation.js → currentPath, navigateTo, navigateUp, renderBreadcrumb
//   files.js      → loadFiles, renderFiles, deleteFile, folders
//   upload.js     → drag-drop, file/folder upload

(async () => {
  const res = await fetch('/api/me');
  if (res.ok) showApp();
  else showLogin();
})();
