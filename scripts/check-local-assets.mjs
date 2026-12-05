import { readFile, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const files = JSON.parse(await readFile(new URL('./local-assets.json', import.meta.url), 'utf8'));
const missing = [];
for (const name of files) {
  try { await access(new URL(name, root)); } catch { missing.push(name); }
}
if (missing.length) {
  console.error('完整本地漫游还需以下自备文件：\n' + missing.join('\n'));
  process.exitCode = 1;
} else {
  console.log('已找到完整本地漫游的所有自备文件。');
}
