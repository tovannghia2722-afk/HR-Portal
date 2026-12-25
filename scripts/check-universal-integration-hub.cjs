#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const scriptMatch = html.match(/<script id="hx-integration-hub">([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Universal Integration Hub script must exist');
const source = scriptMatch[1];
new vm.Script(source, { filename: 'hx-integration-hub.js' });

assert.match(html, /hr-build" content="2026-12-25\.23"/, 'Build version must be updated');
assert.match(html, /hr-unified-navigation-2026-12-24-2/, 'Unified responsive navigation styles must exist');
assert.match(html, /class="mobile-nav-trigger"/, 'Mobile navigation trigger must exist');
assert.match(html, /class="mobile-dock"/, 'Mobile quick-navigation dock must exist');
assert.match(html, /window\.toggleMobileNav=function/, 'Mobile drawer must expose a toggle handler');
assert.match(html, /rpt-trend/, 'Executive report must include redesigned trend chart');
assert.match(html, /rpt-kpis/, 'Executive report must include KPI dashboard cards');
assert.match(html, /rpt-panels/, 'Executive report must include responsive chart panels');
assert.match(html, /rpt-alerts/, 'Executive report must include actionable control summaries');
assert.ok(html.includes('.ih-hero .ih-eyebrow{font-family:var(--font)') && html.includes('font-weight:750;color:#fff'), 'Integration Hub brand eyebrow must use the HR Portal font and high-contrast white');
assert.ok(html.includes('.ih-hero h2{font-family:var(--font)') && html.includes('letter-spacing:-.025em;color:#fff}'), 'Integration Hub title must use the HR Portal font and white brand color');
assert.match(html, /\["integrationHub","Trung tâm kết nối hệ thống","Universal Integration Hub"\]/, 'Settings menu must expose Integration Hub');
assert.match(source, /addView\('integrationHub'/, 'Integration Hub must register its route');
assert.match(source, /u\.protocol!=='https:'/,
  'Connector endpoints must require HTTPS');

assert.ok(source.includes("if(u.hash)"), 'Endpoint URL fragments must be rejected');
assert.ok(source.includes("host.includes(':')") && source.includes("const isIpv4=ip4.length===4"), 'IPv4/IPv6 literals must be rejected');
assert.ok(source.includes("!host.includes('.')"), 'Single-label hosts must be rejected');
assert.ok(source.includes("reserved.some(s=>host.endsWith(s))"), 'Local and reserved DNS suffixes must be rejected');
assert.ok(source.includes("host.split('.').some(label=>"), 'DNS label syntax and length must be validated');
assert.match(source, /method:'GET'/, 'Browser endpoint probe must be GET-only');
assert.match(source, /credentials:'omit'/, 'Browser endpoint probe must omit cookies');
assert.match(source, /setTimeout\(\(\)=>ctl\.abort\(\),10000\)/,
  'Endpoint probe must have a bounded timeout');
assert.match(source, /ext==='json'/, 'JSON import must be supported');
assert.match(source, /ext==='csv'\|\|ext==='tsv'/, 'CSV/TSV import must be supported');
assert.match(source, /ext==='xml'/, 'XML import must be supported');
assert.match(source, /SCHEMAS=\{/, 'Canonical entity schemas must exist');
assert.match(source, /required=SCHEMAS\[I\.entity\]\.required/,
  'Mapped records must validate required fields');
assert.match(source, /records:I\.output/, 'Mapped data export must be available');
assert.doesNotMatch(source, /\bsb\.from\s*\(/,
  'Integration Hub must not write directly to Supabase');
assert.doesNotMatch(source, /Authorization\s*:/i,
  'Browser module must not attach authorization secrets');
assert.match(source, /localStorage\.setItem\(STORE_KEY,JSON\.stringify\(\{version:VERSION,connectors:I\.connectors,logs:I\.logs\}\)\)/,
  'Local storage may persist only connector metadata and non-sensitive logs');

console.log('Universal Integration Hub contract passed: route, syntax, HTTPS, GET-only, bounded probe, file formats, mappings and no direct Supabase writes.');
