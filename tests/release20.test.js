const test=require('node:test'),assert=require('node:assert/strict');
const {check,ask}=require('../utils/providers');
const reply=answer=>Response.json({choices:[{message:{content:JSON.stringify(answer)}}]});
function setup(t){
 const original=process.env;
 process.env={...original,GROQ_API_KEY:'  "test-credential" ',GROQ_MODEL:'models/obsolete'};
 t.after(()=>{process.env=original});
}
test('connection probe normalizes keys and retries unavailable models without resume data',async t=>{
 setup(t);const models=[];
 t.mock.method(global,'fetch',async(url,req)=>{
  assert.equal(req.headers.Authorization,'Bearer test-credential');
  const {messages,model}=JSON.parse(req.body);
  assert.deepEqual(JSON.parse(messages[1].content),{test:true});
  models.push(model);
  return models.length===1?new Response('',{status:404}):reply({ok:true});
 });
 assert.match((await check())[0],/connected/);
 assert.deepEqual(models,['obsolete','openai/gpt-oss-120b']);
});
test('invalid key response cannot expose secrets',async t=>{
 setup(t);
 t.mock.method(global,'fetch',async()=>Response.json({error:{message:'test-credential rejected'}},{status:401}));
 const output=(await check())[0];
 assert.match(output,/401/);assert.doesNotMatch(output,/test-credential/);
});
test('retry unsupported JSON mode with the same JSON-only instructions',async t=>{
 setup(t);
 t.mock.method(global,'fetch',async(url,req)=>JSON.parse(req.body).response_format?Response.json({error:{message:'response_format unsupported'}},{status:400}):reply({ok:true}));
 assert.equal((await ask('groq','Test',{})).ok,true);
});
