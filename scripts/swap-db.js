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

// Verify required tables using Python's sqlite3 (no sqlite3 CLI needed).
const { execFileSync } = require('child_process');
const check = `
import sqlite3, sys
c = sqlite3.connect('file:' + sys.argv[1] + '?mode=ro', uri=True)
names = {r[0] for r in c.execute("select name from sqlite_master where type='table'")}
missing = [t for t in ['books','verses','verses_fts','commentary','prayers','fixed_feasts','saints'] if t not in names]
if missing:
    sys.exit('Missing tables: ' + ', '.join(missing))
print('verses:', c.execute('select count(*) from verses').fetchone()[0])
if 'meta' in names:
    print('meta:', c.execute('select schema_version, content_version from meta limit 1').fetchone())
`;
try {
  process.stdout.write(execFileSync('python3', ['-c', check, destNative], { encoding: 'utf8' }));
} catch (e) {
  console.error('Database check failed:', e.stderr || e.message);
  process.exit(1);
}

const sizeMb = (fs.statSync(destNative).size / (1024 * 1024)).toFixed(2);
console.log(`Swapped nepsis.db (${sizeMb} MB) into:`);
console.log('  -', destNative);
console.log('  -', destWeb);
