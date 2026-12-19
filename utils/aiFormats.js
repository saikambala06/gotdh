// Strict Groq schemas require every property and disallow unknown fields.
const string={type:'string'},integer={type:'integer'};
const array=items=>({type:'array',items});
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const schemas={
 posting:object({title:string,company:string,location:string,workMode:string,employmentType:string,salary:string,skills:array(string),qualifications:array(string),highlights:array(string)}),
 letter:object({letter:string}),
studio:object({targetTitle:string,summary:string,skills:array(string),edits:array(object({id:integer,text:string}))}),
 probe:object({ok:{type:'boolean'}})
};
function format(model,task){
 if(/^openai\/gpt-oss-(20|120)b$/.test(model)&&schemas[task])
  return {type:'json_schema',json_schema:{name:task,strict:true,schema:schemas[task]}};
 return {type:'json_object'};
}
function limited(res,obj){
 const reason=
  /per day|daily/i.test(obj?.error?.message||'')?'Daily limit reached. Check your account reset time.':
  /tokens per minute|\btpm\b/i.test(obj?.error?.message||'')?'Token rate limit. Use a shorter posting or wait for the reset.':
  'Provider throttled the request. Check usage, concurrency and available credits.';
 const retry=res.headers?.get('retry-after');
 const delay=retry?(/^\d+(\.\d+)?$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now()):0;
 const wait=Number.isFinite(delay)&&delay>0?Math.ceil(delay/1000):0;
 return {message:'HTTP 429 · '+reason+(wait?' Provider retry interval '+wait+'s.':''),ms:wait?wait*1000:60000};
}
module.exports={format,limited};
