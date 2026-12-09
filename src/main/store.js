// Simple JSON storage in the user's app-data folder.
const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');

function file(name) {
  return path.join(app.getPath('userData'), name);
}

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(name, data) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  const tmp = file(name) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file(name));
}

// Secrets (Discord token) are encrypted with the OS keychain when available.
function saveSecret(name, value) {
  if (value == null) {
    try { fs.unlinkSync(file(name)); } catch {}
    return;
  }
  const str = JSON.stringify(value);
  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(str)
    : Buffer.from(str, 'utf8');
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(file(name), data);
}

function loadSecret(name) {
  try {
    const buf = fs.readFileSync(file(name));
    const str = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(buf)
      : buf.toString('utf8');
    return JSON.parse(str);
  } catch {
    return null;
  }
}

module.exports = { readJson, writeJson, saveSecret, loadSecret };
