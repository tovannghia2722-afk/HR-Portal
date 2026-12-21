#!/usr/bin/env node
'use strict';

// Static compatibility guard for organization profile metadata.
// This deliberately does not execute browser code or connect to Supabase.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const profileStart = html.indexOf('const prof={rows:()=>HXD.rows(\'company_profiles\')}');
const profileEnd = html.indexOf("addView('companyProfiles'", profileStart);
assert.ok(profileStart >= 0 && profileEnd > profileStart,
  'Company profile module must remain present and registered');

const moduleSource = html.slice(profileStart, profileEnd);
assert.match(moduleSource, /const infoOf=r=>\{const x=Object\.assign\(\{jurisdiction:'VN'\},r\.info\|\|\{\},\{name:r\.name\}\)/,
  'Existing profile info must be read with defaults while retaining stored keys');
assert.match(moduleSource, /const info=Object\.assign\(\{\},row\?\.info\|\|\{\},\{/,
  'Editing a profile must merge into existing info instead of replacing unknown metadata');

for (const key of [
  'organization_type', 'jurisdiction', 'capability_packs',
  'tax_code', 'industry', 'region', 'size', 'address', 'note'
]) {
  assert.ok(moduleSource.includes(key), 'Organization profile metadata missing: ' + key);
}

for (const pack of [
  'public_service', 'healthcare', 'education', 'enterprise', 'field_ops', 'nonprofit'
]) {
  assert.ok(moduleSource.includes(pack), 'Capability pack missing: ' + pack);
}

assert.match(moduleSource, /Array\.isArray\(x\.capability_packs\)\?x\.capability_packs:\[\]/,
  'Malformed or legacy capability_packs must safely default to an empty list');
assert.match(moduleSource, /capability_packs,tax_code:v\.tax_code/,
  'Saved profile metadata must include selected capability packs and existing organization fields');
assert.match(moduleSource, /if\(row\)\{await HXD\.save\('company_profiles',\{id:row\.id,name:v\.name,info\}\)/,
  'Profile edit must retain the existing record identity');
assert.match(moduleSource, /Selected capability packs are profile metadata only|Các bộ nghiệp vụ được chọn hiện là metadata/i,
  'Capability packs must not be represented as authorization or automatic feature activation');

console.log('Company profile backward-compatibility contract passed (static source checks only).');
