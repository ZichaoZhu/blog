import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {generateScaleNotes,auditScaleModel,assertScalePageLinks} from '../../scripts/benchmark-content';import {getPublicNotes,type NoteRecord} from '../../src/utils/note-model';import type {MigrationManifest} from '../../scripts/migration/convert';

test('scale checks archive timelines and ordinary lists with exact order and multiplicity',()=>{
 const html = `<a href="/notes/a/" class="toc-item archive-post">A</a>
  <a href="/notes/b/" class="archive-post">B</a>
  <a href="/notes/c/" class="post-card-title">C</a>`;
 const archive=['/notes/a/','/notes/b/'];
 for(const url of ['/archive/','/archive/2026/page/2/']){
  assertScalePageLinks(html,url,archive);
  assert.throws(()=>assertScalePageLinks(html,url,[...archive].reverse()),assert.AssertionError);
  assert.throws(()=>assertScalePageLinks(html+html,url,archive),assert.AssertionError);
 }
 assertScalePageLinks(html,'/notes/page/2/',['/notes/c/']);
});
test('scale fixture reaches exact varied taxonomy without changing original metadata',async()=>{
 const m:MigrationManifest=JSON.parse(await readFile('migration/manifest.json','utf8'));const originals:NoteRecord[]=m.records.map(r=>({entryId:r.sourcePath,data:r,hasBody:r.hasBody}));const before=JSON.stringify(originals);const added=generateScaleNotes(originals,500);const all=getPublicNotes([...originals,...added]);assert.equal(all.length,500);assert.deepEqual(Object.fromEntries(['course','paper','log','idea','experiment','note'].map(t=>[t,all.filter(n=>n.data.type===t).length])),{course:200,paper:180,log:50,idea:30,experiment:20,note:20});assert.equal(new Set(all.map(n=>n.data.slug)).size,500);assert.equal(JSON.stringify(originals),before);assert.ok(added.some(n=>!n.data.date));assert.ok(new Set(added.map(n=>n.entryId)).size>20);
});
test('500-note report checks distinct content, topic overlap, lecture order, route bounds and body-free context',async()=>{
 const m:MigrationManifest=JSON.parse(await readFile('migration/manifest.json','utf8'));const original=m.records.map(r=>({entryId:r.sourcePath,data:r,hasBody:r.hasBody}));const records=[...original,...generateScaleNotes(original,500)];
 const report=auditScaleModel(records);assert.equal(report.articleCount,500);assert.equal(report.notesPages,20);assert.ok(report.collectionPages>20);assert.equal(Object.values(report.courseCounts).reduce((a,b)=>a+b,0),200);assert.ok(report.topicMemberships>500);assert.equal(report.maxPageItems,25);assert.equal(report.contextIsBodyFree,true);
});
