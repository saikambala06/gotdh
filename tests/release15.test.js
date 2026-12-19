const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
test('no provider dropdown, loading popup or expanded detail actions',()=>{
 for(const f of ['public/studio.html','public/js/api.js','browser-extension/content/content.js','browser-extension/content/panel-ui.js']){
  assert.doesNotMatch(fs.readFileSync(f,'utf8'),/Review engine|Loading workspace|More qualifications|Other themes|Fill contact fields|Resume evidence|<summary[^>]*>Job description/i);
 }
});
test('Saved jobs validate independently of applications and hide snapshots in default queries',async()=>{
 const Job=require('../models/Job');
 const job=new Job({user:'612345678901234567890123',company:'Demo',title:'Engineer',status:'Saved',favorite:true});
 await job.validate();assert.equal(Job.schema.path('resumeUsed').options.select,false);
});
