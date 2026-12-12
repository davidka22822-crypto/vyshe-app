const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');
const entries = ['index.html', 'config.js', 'manifest.json', 'offline.html', 'sw.js', 'css', 'js', 'data', 'icons', 'admin'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const entry of entries) {
  const from = path.join(root, entry);
  if (!fs.existsSync(from)) continue;
  fs.cpSync(from, path.join(out, entry), { recursive: true });
}

console.log('Веб-версия ВЫШЕ подготовлена для Android в папке www.');
