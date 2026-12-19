const test=require('node:test'),assert=require('node:assert/strict');
const ATS=require('../public/js/atsScore');
const {analyze}=require('../public/js/atsScore');
const jd='Our company has 30 years of experience in customer service.\nQualifications\n4+ years of experience in data engineering.\nExperience with SQL and cloud platforms (e.g., AWS Glue, Amazon Redshift).';
test('company age and example tools are not candidate minimums',()=>{
 const a=analyze(jd);
 assert.equal(a.minimum.years,4);assert.equal(a.importance.SQL,2);
 assert.equal(a.importance.Redshift,.5);assert.equal(a.importance['AWS Glue'],.5);
 assert.ok(!a.skillsFound.includes('Customer service'));
 assert.equal(analyze('Requirements\n30 years of professional experience required').minimum.years,30);
 assert.equal(analyze('Preferred qualifications\n10 years of nursing experience').minimum,null);
 assert.equal(analyze('Benefits\nAfter 5 years of service receive paid leave').minimum,null);
});
test('ISO dates and overlapping roles',()=>{
 const e={startDate:'2019-01',endDate:'2022-12-31'};
 assert.equal(ATS.duration([e,e]),4);
 const a=ATS.assess({experience:[{...e,role:'Sr. Engineer'}]},{description:jd,title:'Senior Engineer'});
 assert.equal(a.rows.find(c=>c.label==='Job title').value,1);
 assert.equal(a.rows.find(c=>c.label==='Experience').value,1);
});
for(const [name,term,example] of [['nursing','BLS','Provided basic life support'],['finance','Financial modeling','Built financial modelling workflows'],['mechanical','SolidWorks','Created tooling drawings with SolidWorks'],['data','SQL','Queried sales data with SQL']]){
 test(name+' requires work evidence for full credit',()=>{
  const text='Required skills: '+term;
  const r={skills:[term],experience:[{description:'Prepared reports.'}]};
  const before=ATS.assess(r,{description:text});
  assert.deepEqual(before.weak,[term]);
  r.experience[0].description=example;
  const after=ATS.assess(r,{description:text});
  assert.ok(after.total>before.total);assert.deepEqual(after.weak,[]);
 });
}
