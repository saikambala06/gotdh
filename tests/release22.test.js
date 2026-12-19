const test=require('node:test'),assert=require('node:assert/strict');
const {generateCoverLetterWithAI}=require('../utils/aiResumeParser');
const {check}=require('../utils/providers');
const {limited}=require('../utils/aiFormats');
const letter='I am applying for the analyst role. My background includes building SQL dashboards for reporting teams.';
const run=()=>generateCoverLetterWithAI({skills:['SQL'],experience:[{role:'Analyst',description:'Built SQL dashboards.'}]},'Analyst','Example','Required qualifications: SQL dashboards.');
const ok=()=>Response.json({choices:[{message:{content:JSON.stringify({letter})},finish_reason:'stop'}]});
function setup(t){
 const env=process.env;
 process.env={...env,GROQ_API_KEY:'example',GROQ_MODEL:''};
 t.after(()=>{process.env=env});
}
for(const cause of ['json_validate_failed','length','malformed']){
 test('recover a Groq cover letter after '+cause,async t=>{
  setup(t);
  const requests=[];
  t.mock.method(global,'fetch',async(url,opts)=>{
   requests.push(JSON.parse(opts.body));
   if(requests.length>1)return ok();
   if(cause==='json_validate_failed')return Response.json({error:{code:cause,failed_generation:'private data'}},{status:400});
   return Response.json({choices:[{message:{content:'{"letter":"unfinished'},finish_reason:cause==='length'?'length':'stop'}]});
  });
  assert.equal(await run(),letter);
  assert.equal(requests.length,2);
  assert.equal(requests[0].response_format.json_schema.strict,true);
  assert.match(requests[1].messages[0].content,/short/);
  assert.equal(requests[1].reasoning_effort,'low');
 });
}
test('Groq distinguishes daily and token limits without exposing upstream errors',()=>{
 const res=new Response('',{status:429});
 for(const [message,pattern] of [['tokens per minute private',/Token rate/],['daily limit private',/Daily limit/]]){
  const result=limited(res,{error:{message}});
  assert.match(result.message,pattern);assert.doesNotMatch(result.message,/private/);
 }
});
test('Groq throttling respects Retry-After during connection checks and letters',async t=>{
 setup(t);
 const calls=[];
 t.mock.method(global,'fetch',async url=>{
  calls.push(new URL(url).host);
  return Response.json({error:{message:'tokens per minute'}},{status:429,headers:{'Retry-After':'125'}});
 });
 await assert.rejects(run(),/429/);
 assert.match((await check())[0],/125s/);
 await assert.rejects(run(),/Next attempt/);
 assert.deepEqual(calls,['api.groq.com']);
});
