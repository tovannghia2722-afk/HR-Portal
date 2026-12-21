#!/usr/bin/env node
'use strict';

// Protect the portal's existing navigation contract. New routes/views are welcome;
// removing or renaming an existing identifier requires explicit owner approval.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const baseline = JSON.parse(fs.readFileSync('scripts/legacy-route-contract.json', 'utf8'));
const start = html.indexOf('const ROUTES={');
assert.ok(start >= 0, 'ROUTES registry must remain present');
const end = html.indexOf('\n};', start);
assert.ok(end > start, 'ROUTES registry must remain syntactically bounded');
const routeBlock = html.slice(start, end);
const routeIds = new Set(
  [...routeBlock.matchAll(/(?:^|[,{}\n])\s*([A-Za-z_$][\w$]*)\s*:\s*\{/g)]
    .map(match => match[1])
);
const viewIds = new Set(
  [...html.matchAll(/addView\(\s*['"]([^'"]+)['"]/g)]
    .map(match => match[1])
);

const missingRoutes = baseline.route_ids.filter(id => !routeIds.has(id));
const missingViews = baseline.dynamic_view_ids.filter(id => !viewIds.has(id));
assert.deepEqual(missingRoutes, [], 'Legacy ROUTES IDs must not be removed or renamed');
assert.deepEqual(missingViews, [], 'Legacy addView IDs must not be removed or renamed');
console.log(
  'Legacy navigation contract passed: ' +
  baseline.route_ids.length + ' route IDs and ' +
  baseline.dynamic_view_ids.length + ' dynamic view IDs preserved.'
);
