const ai=require('./providers');
const M=require('../public/js/atsScore');
const words=s=>String(s).toLowerCase().match(/[\p{L}\d+#%.$-]+/gu)||[];
function valid(before,after,allowed=[]){
 if(typeof after!=='string'||after.trim().length<12||after.length>before.length*1.45+40||/[\n<>@]|https?:/i.test(after))return false;
 if(/\b(no|not|without|never)\b/i.test(before)!==/\b(no|not|without|never)\b/i.test(after))return false;
 const nums=s=>s.match(/[$₹€£]?\d+(?:[.,]\d+)*[%x+]?/gi)||[];
 if(JSON.stringify(nums(before))!==JSON.stringify(nums(after)))return false;
 const oldSkills=M.detect(before),newSkills=M.detect(after);
 if(newSkills.some(k=>!oldSkills.includes(k)&&!allowed.includes(k))||oldSkills.some(k=>!newSkills.includes(k)))return false;
 const base=new Set(words([before,...allowed].join(' ')).map(x=>x.replace(/\.$/,'')));
 const terms=words(after).map(x=>x.replace(/\.$/,'')).filter(x=>x.length>3);
 return terms.filter(x=>base.has(x)).length>=terms.length*.55&&
 !terms.some(x=>/^(led|owned|managed|directed|architected|expert|senior|certified|launched|saved|increased|reduced)$/.test(x)&&!base.has(x));
}
async function build(r,o){
 const job={...o,description:o.jobDescription};
 const report=M.assess(r,job),changes=[];
 function propose(field,before,after,why,index){
  if(after&&JSON.stringify(before)!==JSON.stringify(after))changes.push({field,before,after,why,index});
 }
 const skills=[...new Set([...(r.skills||[]),...(r.skillGroups||[]).flatMap(g=>g.items)])];
 const depth=['light','deep'].includes(o.level)?o.level:'balanced';
 const weight=k=>report.importance[k]||1;
 const selected=report.missing.filter(k=>Array.isArray(o.confirmed)&&o.confirmed.includes(k));
 const includes=(s,k)=>s.toLowerCase()===k.toLowerCase()||M.supports(s,k);
 const ranked=[...report.matched,...selected].sort((a,b)=>weight(b)-weight(a));
 const wanted=new Set((o.jobDescription.toLowerCase().match(/[a-z]{3,}/g)||[]).filter(x=>!['about','their','other','using','should','experience','years','skills','requirements','required','preferred','ability'].includes(x)));
 const relevance=text=>{
  const overlap=new Set((text.toLowerCase().match(/[a-z]{3,}/g)||[]).filter(x=>wanted.has(x)));
  return ranked.reduce((n,k)=>n+(includes(text,k)?weight(k):0),0)+Math.min(5,overlap.size)*.12;
 };
 let id=0;
 const groups=(r.experience||[]).map((e,role)=>(e.description||'').split('\n')
  .map((text,line)=>({id:id++,role,line,text,rank:relevance(text)+(/\d+%|\$\d/.test(text)?.25:0)}))
  .filter(b=>b.text.trim().length>10&&!/^\s*(environment|technologies|tools|tech stack)\s*:/i.test(b.text))
  .sort((a,b)=>b.rank-a.rank).slice(0,depth==='light'?1:depth==='deep'?Infinity:3));
 // Prefer distinct, well-supported requirements across the opening bullets.
 for(const group of groups){
  if(group.length<3)continue;
  const seen=ranked.filter(k=>includes(group[0].text,k));
  const gain=b=>b.rank-.7*seen.reduce((n,k)=>n+(includes(b.text,k)?weight(k):0),0);
  const rest=group.slice(1).sort((a,b)=>gain(b)-gain(a));
  group.splice(1,group.length-1,...rest);
 }
 const focus=[];
 for(let i=0;groups.some(g=>g[i]);i++)for(const g of groups)if(g[i])focus.push(g[i]);
 const bullets=focus.filter(b=>b.text.length<=600).slice(0,22);
 const summary=r.summary||'';
 const allowed=ranked.filter(k=>selected.includes(k)||report.evidence[k]?.label!=='Education');
 const maxSkills=depth==='light'?3:depth==='balanced'?8:20;
 const guidance={
  light:'Low polish. Select two or three supported priority skills when available. Lightly rewrite one supplied bullet per role for clarity.',
  balanced:'Medium rewrite. Prioritize supported missing-from-list skills. Rewrite up to three relevant bullets per role to emphasize method, purpose and verified results.',
  deep:'High alignment. Review every supplied line. Rewrite relevant bullets across all roles. For each newly listed skill with a source bullet, surface that specific supporting example in the same role. Never synthesize experience.'
 };
 const instructions=[
  'Edit a resume for the supplied role. For the target headline, copy the exact target job title into targetTitle, without altering any historical role. Return JSON {"targetTitle":"...","summary":"...","skills":["..."],"edits":[{"id":0,"text":"..."}]}.',
  'Write a concise, natural summary emphasizing the strongest documented overlap. Retain factual scope, seniority and numbers. Use the original summary and proven terms only. Leave blank if no defensible improvement.',
  'Choose at most '+maxSkills+' skills in priority order exactly from allowedSkills. Prioritize mandatory skills demonstrated in work over optional tools. Confirmed skills are for the skills list only.',
  'Improve ATS relevance by emphasizing up to four strongest verified matches in the summary and covering distinct priority skills in the first two bullets of each role where supported. Never promote an evidence gap into a work claim.',
  'For each role return edits in strongest-first order, using each supplied id once at most. Put a verified outcome or relevant tool early. Preserve the method, result, numbers, ownership, tense, negations and tools of that specific line. Never move facts across lines. Use original text for a reorder only.',
  guidance[depth],'At every level, propose skills and bullet rewrites together when supported. Avoid keyword stuffing and invented outcomes. Never add a confirmed-only tool to work history.'
 ].join(' ');
 let result;
 try{
  if(!ai.available().length)throw ai.failure('Configure GROQ_API_KEY on the server and redeploy.');
  result=await ai.ask(null,instructions,{level:depth,target:o.title,posting:o.jobDescription.slice(0,10000),
   requirements:allowed.map(skill=>({skill,weight:weight(skill),quote:report.jobSources[skill]?.slice(0,280)})),
   evidenceGaps:report.weak,roles:(r.experience||[]).map(e=>e.role),
   notYetListed:allowed.filter(k=>!skills.some(s=>includes(s,k))),allowedSkills:allowed,confirmed:selected,proven:report.matched.filter(k=>!report.evidence[k].related),
   summary,bullets:bullets.map(({id,role,text})=>({id,role,text}))},'studio');
 }catch(err){
  throw ai.failure(err.safe?err.message:'Groq could not generate suggestions. Check AI settings and retry.',503);
 }
 if(o.title?.trim()&&result.targetTitle?.trim?.()===o.title.trim()&&o.title.length<=200&&!/[<>\r\n]/.test(o.title))
  propose('targetTitle',r.targetTitle||'',o.title.trim(),'Target role • Resume headline');
 const choices=Array.isArray(result.skills)?result.skills:[];
 const promoted=[];
 for(const k of choices){
  if(typeof k!=='string')continue;
  const chosen=allowed.find(t=>t.toLowerCase()===k.trim().toLowerCase()||M.detect(k).length===1&&M.forms(k)[t]?.toLowerCase()===k.trim().toLowerCase());
  if(!chosen)continue;
  const name=skills.find(s=>s.toLowerCase()===chosen.toLowerCase())||skills.find(s=>M.supports(s,chosen))||chosen;
  if(!promoted.includes(name))promoted.push(name);
  if(promoted.length===maxSkills)break;
 }
 if(promoted.length)propose('skills',skills,[...promoted,...skills.filter(k=>!promoted.includes(k))],
   'AI skill priorities • '+promoted.join(', ')+(promoted.some(k=>selected.includes(k))?' • Verify selected additions.':''));
 if(changes.at(-1)?.field==='skills')changes.at(-1).featured=promoted;
 if(summary&&valid(summary,result.summary,report.matched.filter(k=>!report.evidence[k].related))&&relevance(result.summary)>=relevance(summary)-.25)
  propose('summary',summary,result.summary.trim(),'AI summary • Emphasize relevant experience');
 const edits=Array.isArray(result.edits)?result.edits:[];
 const accepted=new Map();
 for(const edit of edits){
  const b=bullets.find(x=>x.id===edit?.id);
  if(!b||accepted.has(b.id)||!valid(b.text,edit.text)||relevance(edit.text)<relevance(b.text)-.25)continue;
  accepted.set(b.id,{...b,after:edit.text.trim()});
 }
 for(const [i,e] of (r.experience||[]).entries()){
  const order=[...accepted.values()].filter(b=>b.role===i);
  if(!order.length)continue;
  const original=e.description,lines=original.split('\n');
  const slots=lines.map((_,n)=>n).filter(n=>lines[n].trim()&&!/^\s*(environment|technologies|tools|tech stack)\s*:/i.test(lines[n]));
  const rest=slots.filter(n=>!order.some(b=>b.line===n)).map(n=>lines[n]);
  const sequence=[...order.map(b=>b.after),...rest];
  slots.forEach((n,j)=>lines[n]=sequence[j]);
  if(original===lines.join('\n'))continue;
  propose('experience',original,lines.join('\n'),[e.role,e.company].filter(Boolean).join(' • ')+' · AI edits',i);
  changes.at(-1).bullets=order.map((b,j)=>({before:b.text,after:b.after,position:slots[j]+1}));
 }
 // Filter AI proposals against the same score as Studio. Never generate substitute edits.
 const projected=structuredClone(r);
 let score=report.total;
 for(const change of [...changes]){
  const obj=change.field==='experience'?projected.experience[change.index]:projected;
  const key=change.field==='experience'?'description':change.field;
  const previous=obj[key];
  obj[key]=change.after;
  const next=M.assess(projected,job).total;
  if(score!=null&&next!=null&&next<score){
   obj[key]=previous;
   changes.splice(changes.indexOf(change),1);
  }else score=next;
 }
 const notice=changes.length?'Groq AI • Verify the proposed changes.':'Groq returned no verified improvements. Your draft is unchanged.';
 return {changes,notice,reviewed:groups.map((_,i)=>bullets.filter(b=>b.role===i).length)};
}
module.exports={build,valid};
