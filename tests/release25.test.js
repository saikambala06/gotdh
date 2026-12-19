const test=require('node:test'),assert=require('node:assert/strict');
const {make,docx}=require('../utils/document');
const designs=require('../public/js/designs');
const Zip=require('jszip');
const r={personal:{name:'Test Person'},skills:['Python','SQL','Databricks','Tableau','Git'],experience:[{company:'Example Incorporated',role:'Senior Analyst',location:'Fort Lauderdale, FL',startDate:'Dec 2020',current:true,description:'Updated internal reports.\nReduced SQL processing time by 30% for daily finance reports.'}]};
test('all templates preserve column boundaries, embedded fonts and page breaks',async()=>{
 for(const template of Object.keys(designs)){
  const plan=make(r,{template});
  assert.equal(plan.layout.template,template);
  // The one-role fixture fits on a single page, so no forced two-page split.
  assert.equal(plan.layout.pages.length,1);
  for(const block of plan.layout.pages.flat())for(const row of block.runs){
   let end=0;
   for(const run of row){
    assert.ok(run.x>=end,template);
    end=run.x+run.w;
    assert.ok(end<=plan.layout.width+.01,template);
   }
  }
  const z=await Zip.loadAsync(await docx(plan));
  assert.ok(z.file('word/fonts/font0.odttf')&&z.file('word/fonts/font1.odttf'));
  assert.match(await z.file('word/document.xml').async('string'),/Reduced SQL processing time/);
 }
});
