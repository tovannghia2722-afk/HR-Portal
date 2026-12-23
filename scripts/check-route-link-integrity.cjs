#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');

const metaBuild=html.match(/<meta name="hr-build" content="([^"]+)"/)?.[1];
const runtimeBuild=html.match(/window\.HR_BUILD=['"]([^'"]+)['"]/)?.[1];
assert.ok(metaBuild,'HTML build marker must exist');
assert.equal(runtimeBuild,metaBuild,'Runtime and HTML build markers must stay synchronized');

const menuBlock=html.match(/const GR=\[([\s\S]*?)\n\];/);
assert.ok(menuBlock,'Management menu registry must exist');
const menuKeys=[...menuBlock[1].matchAll(/\[\s*"([^"]+)"\s*,\s*"[^"]+"\s*,\s*"[^"]+"\s*\]/g)].map(m=>m[1]);
assert.ok(menuKeys.length>0,'Menu must contain routes');
const duplicateKeys=menuKeys.filter((key,index)=>menuKeys.indexOf(key)!==index);
assert.deepEqual([...new Set(duplicateKeys)],[],'A menu route must not be duplicated under multiple labels');

const routeBlock=html.match(/const ROUTES=\{([\s\S]*?)\nconst iconOf/);
assert.ok(routeBlock,'Central route registry must exist');
const routeKeys=new Set();
for(const m of routeBlock[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*:\s*\{view:/g))routeKeys.add(m[1]);
for(const re of [
  /addMod\(\s*['"]([^'"]+)['"]/g,
  /addView\(\s*['"]([^'"]+)['"]/g,
  /docPage\(\s*['"]([^'"]+)['"]/g,
  /ROUTES\.([A-Za-z_$][\w$]*)\s*=/g,
  /V\.([A-Za-z_$][\w$]*)\s*=\s*function/g
]){
  let m;while((m=re.exec(html)))routeKeys.add(m[1]);
}
for(const m of html.matchAll(/V\.([A-Za-z_$][\w$]*)\s*=\s*\(/g))routeKeys.add(m[1]);
const records=html.match(/var P;P=\[([\s\S]*?)\];/);
assert.ok(records,'Shared HR records route registry must exist');
for(const m of records[1].matchAll(/\[\s*['"]([^'"]+)['"]/g))routeKeys.add(m[1]);
const unlinked= [...new Set(menuKeys)].filter(key=>!routeKeys.has(key));
assert.deepEqual(unlinked,[],'Every menu item must resolve to a registered screen');

const deskRoutes=html.match(/const routes=\[([\s\S]*?)\];/);
assert.ok(deskRoutes,'Smart workbench route picker must exist');
const pickerKeys=[...deskRoutes[1].matchAll(/\[\s*['"]([^'"]+)['"]\s*,\s*['"][^'"]+['"]\s*,\s*['"][^'"]+['"]\s*\]/g)].map(m=>m[1]).filter(Boolean);
const pickerMissing=pickerKeys.filter(key=>!routeKeys.has(key));
assert.deepEqual(pickerMissing,[],'Every smart-workbench route option must resolve to a registered screen');

assert.match(html,/from\(["']law_docs["']\).*hr_code_catalog|from\(["']law_docs["']\)[\s\S]{0,500}hr_code_catalog/,'Legal code catalog must use the existing law_docs table');
assert.match(html,/d\.group_key!==['"]hr_code_catalog['"]/,'Legal code catalog records must stay separate from the general law library');
assert.doesNotMatch(html,/from\(["']hr_legal_code_catalog["']\)/,'Do not reference the absent hr_legal_code_catalog table');

console.log('Route/link integrity passed: menu routes, smart-workbench links, duplicate menu keys, build markers and legal catalog storage mapping.');
