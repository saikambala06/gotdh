const test=require('node:test'),assert=require('node:assert/strict');
const ATS=require('../public/js/atsScore');
const {parseResumeText}=require('../utils/resumeParser');
const engine=require('../utils/document');
const {analyzeJobWithAI}=require('../utils/aiResumeParser');
const {analyze}=require('../public/js/atsScore');
const jd='Qualifications:\nSQL experience required\n7+ years of experience\nBenefits:\nHybrid schedule';
const resume={summary:'Experienced SQL analyst.',skills:['SQL'],experience:[{role:'Analyst',startDate:'Jan 2020',endDate:'Dec 2023',description:'Responsible for building SQL dashboards.'}]};
test('Custom skill group labels survive import, database validation and export layout',async()=>{
 const parsed=parseResumeText('Alex Test\nTechnical Skills\nCloud & Data Platforms: Azure, OneLake, Microsoft Fabric\nProgramming & Data Processing: Python, Spark SQL, SQL\nClient tools: CRM, Excel');
 const Resume=require('../models/Resume');
 const doc=new Resume({...parsed,title:'Test',user:'612345678901234567890123'});
 await doc.validate();
 assert.equal(doc.skillGroups[1].items[1],'Spark SQL');
 assert.equal(doc.skillGroups.length,3);
 assert.match(engine.make(doc.toObject()).layout.pages.flat().flatMap(b=>b.runs.flat().map(r=>r.text)).join(' '),/Client tools: CRM, Excel/);
});
test('Stop analysis before related job listings',()=>{
 assert.deepEqual(analyze('Required skills:\nSQL\nRelated jobs\nPython and Azure').skillsFound,['SQL']);
});

test('Posting analysis keeps only verified skills and benefits',async t=>{
 const original={...process.env};
 process.env.GROQ_API_KEY='mock';
 t.after(()=>{if(original.GROQ_API_KEY===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=original.GROQ_API_KEY});
 t.mock.method(global,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify({skills:['SQL','Invented'],qualifications:[],highlights:['Hybrid schedule']})}}]}));
 assert.deepEqual((await analyzeJobWithAI('Analyst','',jd)).skills,['SQL']);
});
test('Years, title and tenure are scored separately',()=>{
 assert.equal(ATS.duration([...resume.experience,...resume.experience]),4);
 assert.equal(ATS.duration([{startDate:'2020',endDate:'2022'}]),3);
 const a=ATS.assess(resume,{description:jd,title:'Senior Analyst'});
 assert.equal(a.rows.length,11);
 assert.equal(a.rows.find(c=>c.label==='Job title').value,.5);
 assert.equal(a.total,ATS.assess({...resume,skills:['SQL','SQL']},{description:jd,title:'Senior Analyst'}).total);
 assert.equal(ATS.assess({},{description:'Nothing specified'}).total,null);
});
