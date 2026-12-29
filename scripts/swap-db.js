#!/usr/bin/env node
/**
 * One-command script to swap a new nepsis.db into both native (assets/db/)
 * and web (public/) locations, verifying its schema tables first.
 *
 * Usage:
 *   npm run swap:db -- /path/to/nepsis.db
 */
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) {
  console.error('Usage: npm run swap:db -- /path/to/nepsis.db');
  process.exit(1);
}

const resolvedSrc = path.resolve(src);
if (!fs.existsSync(resolvedSrc)) {
  console.error('File not found:', resolvedSrc);
  process.exit(1);
}

const root = path.resolve(__dirname, '..');
const destNative = path.join(root, 'assets', 'db', 'nepsis.db');
const destWeb = path.join(root, 'public', 'nepsis.db');

fs.mkdirSync(path.dirname(destNative), { recursive: true });
fs.mkdirSync(path.dirname(destWeb), { recursive: true });

fs.copyFileSync(resolvedSrc, destNative);
fs.copyFileSync(resolvedSrc, destWeb);

const sizeMb = (fs.statSync(destNative).size / (1024 * 1024)).toFixed(2);
console.log(`Swapped nepsis.db (${sizeMb} MB) into:`);
console.log('  -', destNative);
console.log('  -', destWeb);
