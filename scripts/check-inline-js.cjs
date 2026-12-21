#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const vm = require('node:vm');

const file = process.argv[2] || 'index.html';
const html = fs.readFileSync(file, 'utf8');
const tags = /<script\\b([^>]*)>([\\s\\S]*?)<\\/script\\s*>/gi;
let match;
let checked = 0;
let skipped = 0;
const errors = [];

while ((match = tags.exec(html))) {
  const attrs = match[1] || '';
  const source = match[2] || '';
  const typeMatch = attrs.match(/\\btype\\s*=\\s*["']?([^\\s"'>]+)/i);
  const type = (typeMatch?.[1] || '').toLowerCase();
  if (/\\bsrc\\s*=/.test(attrs) || (type && !/(java|ecma)script/.test(type))) {
    skipped++;
    continue;
  }
  if (!source.trim()) {
    skipped++;
    continue;
  }
  checked++;
  try {
    new vm.Script(source, { filename: file + ':inline-script-' + checked });
  } catch (error) {
    errors.push(error);
  }
}

console.log('Inline JavaScript blocks checked:', checked);
console.log('Non-JavaScript/external/empty blocks skipped:', skipped);
if (errors.length) {
  for (const error of errors) console.error(error.stack || error);
  process.exitCode = 1;
} else {
  console.log('All checked inline JavaScript blocks parse successfully.');
}
