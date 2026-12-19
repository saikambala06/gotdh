const test=require('node:test'),assert=require('node:assert/strict');
const {automatic,ask,check,available}=require('../utils/providers');
const {analyzeJobWithAI,generateCoverLetterWithAI}=require('../utils/aiResumeParser');
function setup(t,answers){
 const saved=process.env;
 process.env={...saved,GROQ_API_KEY:'groq-test',GROQ_MODEL:'',AI_PROVIDER:'unknown'};
 t.after(()=>{process.env=saved});
 const calls=[];
 t.mock.method(global,'fetch',async(url,req)=>{
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  const body=JSON.parse(req.body);
  assert.equal(req.headers.Authorization,'Bearer groq-test');
  assert.equal(body.model,'openai/gpt-oss-120b');
  assert.equal(body.response_format.type,'json_schema');
  assert.equal(req.redirect,'error');
  assert.doesNotMatch(req.body,/groq-test/);
  calls.push(body.response_format.json_schema.name);
  return Response.json({choices:[{message:{content:JSON.stringify(answers.shift())}}]});
 });
 return calls;
}
test('only Groq can be configured or called',async t=>{
 const calls=setup(t,[{ok:true}]);
 assert.deepEqual(available(),['groq']);
 await assert.rejects(ask('unknown','test',{}),/unavailable/);
 const result=await check();
 assert.deepEqual(calls,['probe']);assert.equal(result.length,1);
 assert.match(result[0],/^Groq .* connected$/);
});
test('unverified posting and incomplete outputs are rejected',async t=>{
 const calls=setup(t,[{skills:['AWS']},{letter:''}]);
 const jd='Qualifications\nExperience with SQL required.';
 await assert.rejects(analyzeJobWithAI('Analyst','Example',jd),/No verified/);
 await assert.rejects(generateCoverLetterWithAI({},'Analyst','Example',jd),/Incomplete/);
 assert.deepEqual(calls,['posting','letter']);
});
test('job and letter use only Groq',async t=>{
 const letter='I am applying for the analyst role. My background includes building SQL dashboards for reporting teams.';
 const calls=setup(t,[{skills:['SQL']},{letter}]);
 const r={skills:['SQL']},jd='Qualifications\nExperience with SQL required.';
 assert.equal((await analyzeJobWithAI('Analyst','Example',jd)).provider,'groq');
 assert.equal(await generateCoverLetterWithAI(r,'Analyst','Example',jd),letter);
 assert.deepEqual(calls,['posting','letter']);
});
test('AI metadata must agree with the active vacancy and source excerpts',async t=>{
 setup(t,[{title:'Data Engineer',company:'Example',location:'Invented',salary:'$180,000',employmentType:'Full-time',workMode:'Remote',skills:['SQL','FakeTool'],highlights:['Free lunch'],qualifications:['Experience with SQL.']}]);
 const result=await analyzeJobWithAI('Data Engineer','Example','Requirements\nExperience with SQL.\nRemote access to systems is provided.',{salary:'$110,000–$180,000',employmentType:'Full-time'});
 assert.deepEqual(result.details,{title:'Data Engineer',company:'Example',location:'',salary:'',workMode:'',employmentType:'Full-time'});
 assert.deepEqual(result.skills,['SQL']);
 assert.deepEqual(result.highlights,[]);
});
test('Flattened Workday headings, AI source IDs, training and inclusive hiring',async t=>{
 const jd="Key Responsibilities Work on reporting for multiple teams.\nWhy Join Us Training and development opportunities.\nWe are an equal opportunity employer.\nMinimum Qualifications Bachelor's degree or equivalent.\n6+ years of experience.\nExperience with Microsoft Power BI, DAX and Power Query.";
 setup(t,[{title:'Engineer',skills:['PowerBI','DAX','power query','notebooks','FakeSkill'],highlights:['R1','R2','R3','R99'],qualifications:['R4','R5','R6']}]);
 const a=await analyzeJobWithAI('Engineer','',jd);
 assert.equal(a.highlights.length,3);
 assert.equal(a.qualifications.length,3);
 assert.ok(a.qualifications[0].startsWith("Bachelor's"));
 assert.deepEqual(a.skills,['Microsoft Power BI','DAX','Power Query']);
 for(const x of [...a.highlights,...a.qualifications])assert.ok(jd.includes(x));
});
