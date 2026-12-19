const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../public/js/atsScore'),studio=require('../utils/studio');
const terms='Databricks, PySpark, SQL, Python, Azure, Data Modeling, CI/CD, Lakehouse Architecture, Cloud Data Platforms, Azure DevOps, Distributed Data Processing, Agile Methodology';
const jobDescription='Qualifications\n5+ years of data engineering experience.\nRequired skills: '+terms;
test('reference posting counts nine of twelve without fixed scores',()=>{
 const a=M.assess({skills:terms.split(', ').slice(0,9)},{description:jobDescription});
 assert.equal(a.skillsFound.length,12);assert.equal(a.matched.length,9);assert.equal(a.score,75);
 assert.equal(a.minimum.years,5);
});
test('AI edits stay tied to a source line, protecting numbers and tools',async t=>{
 const ai=require('../utils/providers');
 t.mock.method(ai,'available',()=>['groq']);
 t.mock.method(ai,'ask',async()=>({provider:'groq',summary:'Built Azure platforms for 20 clients.',edits:[{id:0,text:'Built SQL reports for 10 clients.'},{id:1,text:'Built Python workflows for 90 users.'}]}));
 const r={skills:['Java','SQL'],summary:'Built SQL platforms for 20 clients.',experience:[{description:'Responsible for building SQL reports for 10 clients.\nBuilt Python workflows for 9 users.'}]};
 const {changes}=await studio.build(r,{jobDescription});
 assert.ok(!changes.some(c=>c.field==='summary'&&c.after.includes('Azure')));
 assert.equal(changes.find(c=>c.field==='experience').after,'Built SQL reports for 10 clients.\nBuilt Python workflows for 9 users.');
 assert.deepEqual(r.skills,['Java','SQL']);
});
test('No configured AI or provider failure never generates substitute changes',async t=>{
 const ai=require('../utils/providers');
 const run=()=>studio.build({skills:['Java'],experience:[{description:'Worked with SQL.'}]},{jobDescription,confirmed:['Python']});
 const available=t.mock.method(ai,'available',()=>[]);
 await assert.rejects(run,/GROQ_API_KEY/);
 available.mock.mockImplementation(()=>['groq']);
 const ask=t.mock.method(ai,'ask',async()=>{throw Error('offline')});
 await assert.rejects(run,/Groq/);
 ask.mock.mockImplementation(async()=>({skills:['Unsupported'],edits:[],summary:''}));
 assert.deepEqual((await run()).changes,[]);
});
test('extension hands off posting through session storage and opens packaged Studio',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 let receive,opened,stored;
 const chrome={runtime:{onMessage:{addListener:f=>receive=f},getURL:p=>'chrome-extension://example/'+p},
  action:{},tabs:{create:async({url})=>opened=url},storage:{session:{set:async data=>stored=data}}};
 vm.runInNewContext(fs.readFileSync('browser-extension/background.js','utf8'),{chrome,crypto});
 const result=await new Promise(resolve=>receive({type:'tabs:openTailor',payload:{jobDescription}},null,resolve));
 assert.equal(result.ok,true);assert.ok(!opened.includes('Qualifications'));
 assert.equal(stored[new URL(opened).hash.slice(1)].jobDescription,jobDescription);
 for(const f of ['studio.html','js/studio.js','css/studio.css','js/atsScore.js'])assert.deepEqual(fs.readFileSync('browser-extension/'+f),fs.readFileSync('public/'+f));
});
for(const [level,limit] of [['light',1],['balanced',3],['deep',5]]){
 test(level+' selects relevant bullets separately for each employer',async t=>{
  const ai=require('../utils/providers');
  t.mock.method(ai,'available',()=>['groq']);
  t.mock.method(ai,'ask',async(_,prompt,data)=>({
   skills:['SQL','Python','Databricks','Azure','Unsupported'],
   summary:'Analyst supporting SQL reporting.',
   edits:data.bullets.map(({id,text})=>({id,text}))
  }));
  const roles=Array.from({length:4},(_,i)=>({role:'Analyst',company:'Company '+i,description:[
   'Prepared monthly reports.','Maintained team documentation.','Developed Python tooling.','Built SQL dashboards.','Built SQL and Python workflows.'
  ].join('\n')}));
  const r={skills:['Excel','Java','Python','SQL','Databricks','Azure'],summary:'Analyst supporting reporting.',experience:roles};
  const result=await studio.build(r,{level,jobDescription});
  assert.deepEqual(result.reviewed,[limit,limit,limit,limit]);
  const work=result.changes.filter(c=>c.field==='experience');
  assert.equal(work.length,4);
  for(const c of work){
   assert.equal(c.bullets.length,limit);
   assert.match(c.after,/^Built SQL and Python/);
   assert.deepEqual(c.after.split('\n').sort(),c.before.split('\n').sort());
  }
  const skills=result.changes.find(c=>c.field==='skills').after;
  if(level==='light')assert.equal(skills[3],'Excel');
  assert.ok(result.changes.find(c=>c.field==='summary').after.includes('SQL'));
 });
}
test('structured experience and omitted criteria',()=>{
 assert.equal(M.analyze('Experience: 5-8 years').minimum.years,5);
 assert.equal(M.analyze('Requirements\n60 months of experience').minimum.years,5);
 assert.equal(M.analyze('Preferred qualifications\n5+ years of experience').minimum,null);
});
test('professional template preserves heading, contact and section order',async()=>{
 const engine=require('../utils/document');
 const plan=engine.make({personal:{name:'Alex',phone:'555',email:'test@example.org'},summary:'Data engineer.',skills:['SQL'],certifications:[{name:'Example certificate'}],experience:[{role:'Analyst',company:'Sample Co',description:'Built SQL models.'}]},{template:'Professional'});
 const zip=await require('jszip').loadAsync(await engine.docx(plan));
 const xml=await zip.file('word/document.xml').async('string');
 for(const term of ['Phone: 555','Calibri','Georgia','PROFESSIONAL SUMMARY','TECHNICAL SKILLS','CERTIFICATIONS','EXPERIENCE','w:w="12240"'])assert.ok(xml.includes(term),term);
 assert.ok(xml.indexOf('CERTIFICATIONS')<xml.indexOf('EXPERIENCE'));
});
test('specific work evidence is directional and missing skills are not awarded',()=>{
 const a=M.assess({experience:[{description:'Designed dimensional modeling workflows and Spark SQL queries.'}]},{description:'Requirements: Data modeling, Spark, SQL, MySQL, Databricks'});
 assert.ok(a.evidence['Data modeling'].related);
 assert.deepEqual(a.missing,['MySQL','Databricks']);
 assert.ok(!M.supports('SQL','Spark SQL'));
});
test('the ATS estimate cannot be raised by a target number',()=>{
 const r={skills:['SQL']},j={description:'Required skills: SQL, Python, AWS and Databricks.'};
 assert.equal(M.assess(r,j).total,M.assess(r,{...j,targetScore:92}).total);
 assert.ok(M.assess(r,j).total<88);
});

test('Core requirements are ranked independently of candidate and employer background',()=>{
 const description=[
  'About Us','We use Ruby, Java and Docker.',
  'Required Technical Skills',
  'Power BI, PowerBI, DAX, Power Query, Microsoft Fabric, SQL, Python, PySpark, ETL/ELT, ETL, ELT, Git, JSON, Data modeling, CI/CD, Data pipelines, Data governance, Data transformations, Azure, Kafka, Tableau, React, Snowflake, Excel, Kubernetes.',
  'Preferred Qualifications','Experience with R, MongoDB, C#, AWS, PostgreSQL, C++, Cypress and Jenkins.',
  'Similar Jobs','Required skills: Rust'
 ].join('\n');
 const job={description,extra:['PowerBI','Ruby','Rust','Fabric','DAX','Insurance','FakeTool']};
 const empty=M.compareJob({},job),a=M.assess({skills:['PowerBI','DAX','Ruby','Jenkins']},job);
 assert.deepEqual(a.skillsFound,empty.skillsFound);
 assert.equal(a.skillsFound.length,20);
 assert.deepEqual(a.matched,['Power BI','DAX']);
 assert.equal(a.score,10);
 assert.ok(a.otherSkills.includes('Jenkins'));
 assert.ok(a.missing.includes('Power Query'));
 assert.ok(a.skillsFound.includes('ETL/ELT'));
 assert.ok(!['ETL','ELT','Ruby','FakeTool','Rust','Fabric'].some(k=>a.skillsFound.includes(k)));
});
test('Broader skills require specific evidence, related tools stay separate',()=>{
 const a=M.compareJob({skills:['Power BI','Dimensional Modeling','Fabric Pipelines','Lakehouse'],experience:[{description:'Implemented SQL transformations.\nNever used Copilot.'}]},
 {description:'Required skills: Data modeling, Data pipelines, Data transformations, Data warehouse, Power Query, Microsoft Copilot.'});
 assert.equal(a.score,50);
 assert.ok(a.matched.every(k=>a.evidence[k].related));
 assert.deepEqual(a.missing,['Data warehouse','Power Query','Microsoft Copilot']);
});
test('AI order that buries a stronger opening is filtered without a replacement',async t=>{
 const ai=require('../utils/providers');
 t.mock.method(ai,'available',()=>['groq']);
 t.mock.method(ai,'ask',async()=>({skills:[],summary:'',edits:[{id:1,text:'Prepared weekly reports for clients.'}]}));
 const r={skills:['Python','SQL'],experience:[{description:'Built Python and SQL pipelines.\nPrepared weekly reports for clients.'}]};
 const result=await studio.build(r,{jobDescription:'Required skills: SQL, Python'});
 assert.deepEqual(result.changes,[]);
});
test('AI posting selection stays exclusive across aliases, including an empty set',()=>{
 const description='Required skills: PowerBI, Python, SQL, Java and MySQL';
 const r={skills:['Power BI','SQL','Java']};
 const a=M.assess(r,{description,aiSkills:['PowerBI','Python','FakeTool']});
 assert.deepEqual(a.skillsFound,['Power BI','Python']);
 assert.equal(a.score,50);
 assert.deepEqual(M.assess(r,{description,aiSkills:[]}).skillsFound,[]);
});
test('Applied headline updates title without inventing employment or evidence',()=>{
 const r={targetTitle:'Data Analytics Engineer',skills:['SQL'],experience:[{role:'Data Engineer',description:'Skills: SQL'}]};
 const check=()=>M.assess(r,{title:r.targetTitle,description:'Required skills: SQL'}).rows;
 assert.equal(check().find(x=>x.label==='Job title').value,1);
 assert.equal(check().find(x=>x.label==='Credibility').value,0);
 r.experience[0].description='Created SQL reporting views.';
 assert.equal(check().find(x=>x.label==='Credibility').value,1);
 assert.equal(r.experience[0].role,'Data Engineer');
});
for(const level of ['light','balanced','deep']){
 test(level+' accepts a supported skill addition and source-based rewrite',async t=>{
  const ai=require('../utils/providers');
  t.mock.method(ai,'available',()=>['groq']);
  t.mock.method(ai,'ask',async(_,prompt,data)=>{
   assert.ok(data.notYetListed.includes('SQL'));
   return {skills:['SQL','FakeTool'],edits:[{id:0,text:'Built SQL reports for 10 clients.'}]};
  });
  const r={skills:['Java'],experience:[{description:'Responsible for building SQL reports for 10 clients.'}]};
  const {changes}=await studio.build(r,{level,jobDescription:'Required skills: SQL and Python.'});
  assert.deepEqual(changes.find(c=>c.field==='skills').after,['SQL','Java']);
  assert.equal(changes.find(c=>c.field==='experience').after,'Built SQL reports for 10 clients.');
 });
}
