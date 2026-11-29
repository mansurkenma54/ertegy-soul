'use strict';

const { cpSync, copyFileSync, existsSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const output = resolve(root, 'public');
mkdirSync(output, { recursive: true });
for (const file of ['index.html', 'privacy.html', '404.html', 'manifest.webmanifest', 'sw.js', 'robots.txt', 'sitemap.xml']) {
  const source = resolve(root, file);
  if (existsSync(source)) copyFileSync(source, resolve(output, file));
}
cpSync(resolve(root, 'assets'), resolve(output, 'assets'), { recursive: true });
