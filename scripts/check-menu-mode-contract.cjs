#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');

// The mode switcher is used by inline sidebar buttons, so it must be globally callable.
assert.match(html, /window\.setMode\s*=\s*setMode\s*;/,
  'setMode must be exposed for sidebar inline click handlers');

// Both Personal and Manager controls must be real buttons wired to the same handler.
const personalButtons = [...html.matchAll(/<button[^>]*onclick="setMode\('me'\)"[^>]*>/g)];
const managerButtons = [...html.matchAll(/<button[^>]*onclick="setMode\('mg'\)"[^>]*>/g)];
assert.ok(personalButtons.length >= 2, 'Personal mode buttons must exist in the standard and grouped sidebars');
assert.ok(managerButtons.length >= 2, 'Manager mode buttons must exist in the standard and grouped sidebars');

// Protect the regression fixed previously: go() infers mode from route, so explicit mode
// selection must be restored after navigation and before the final redraw.
const modeFn = html.match(/const setMode\s*=\s*m\s*=>\s*\{([\s\S]*?)\n\};\s*\n\/\/ Expose explicitly/);
assert.ok(modeFn, 'Explicit setMode implementation must remain present');
const body = modeFn[1];
assert.match(body, /if\(m!==["']me["']&&m!==["']mg["']\)return/);
assert.match(body, /if\(m===["']mg["']&&!canManage\(\)\)return/);
assert.match(body, /const route=m===["']me["']\?["']home["']:/);
const goAt = body.indexOf('go(route)');
const restoreAt = body.indexOf('MODE=m');
const drawAt = body.indexOf('draw()');
assert.ok(goAt >= 0 && restoreAt > goAt && drawAt > restoreAt,
  'Mode must be restored after go(route) and before redraw');

// Menu route buttons must navigate through go(), not inert labels or stale anchors.
assert.match(html, /const ni=x=>`<button class="ni[^\n]*onclick="go\('\$\{x\[0\]\}'\)"/,
  'Sidebar route entries must invoke go(route) on click');

console.log('Menu/mode regression contract passed: Personal and Manager click wiring, permission guard, route navigation and explicit mode restoration.');
