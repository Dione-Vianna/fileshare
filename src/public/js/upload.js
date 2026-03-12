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
