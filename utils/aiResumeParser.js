const {ask,automatic,failure}=require('./providers');

function snapshot(r){
 const fields=['summary','skills','experience','projects','education','certifications','languages','publications','achievements'];
 return Object.fromEntries(fields.map(k=>[k,r[k]]));
}
async function generateCoverLetterWithAI(r,title,company,jd){
 return automatic(async provider=>{
 const result=await ask(provider,'Write a concise job-specific first-person letter with only documented experience. Return {"letter":"..."}',{title,company,jd,resume:snapshot(r)},'letter');
 if(typeof result.letter!=='string'||result.letter.trim().length<60||result.letter.length>6000||/\[(?:your name|company name|insert .*?)\]/i.test(result.letter))throw failure('Incomplete cover letter.');
 return result.letter.trim();
 });
}
// Only allow the model to select text that is present in the active posting.
async function analyzeJobWithAI(title,company,jd,metadata={}){
 const fields=['title','company','location','workMode','employmentType','salary'];
 const candidates=Object.fromEntries(fields.map(k=>[k,String(({...metadata,title,company})[k]||'').trim().slice(0,200)]));
 const match=require('../public/js/atsScore');
 const rows=match.postingRows(jd)
  .filter(r=>!/^upload|^how did|not required|no experience (?:in|with)/i.test(r.text))
  .map(({section,text},i)=>({id:'R'+(i+1),section,text}));
 if(!rows.length)return null;
 return automatic(async provider=>{
 const prompt=[
  'Extract the active vacancy only. Use candidates and numbered rows. Copy title, company, location, workMode, employmentType and salary exactly, preserving both pay endpoints and units. Use empty strings when unspecified.',
  'Rank up to 20 specific skills explicitly present in required qualifications and core responsibilities. Preserve complete tool names and exact spelling. Prefer required tools before optional examples. Exclude departments, generic nouns, industries and filler. Do not pad the count.',
  'For highlights and qualifications return row IDs only. Choose 3 distinct highlights when available, prioritizing scope of work, training, working conditions and inclusive hiring policy. Exclude advertising, employer history and questions.',
  'Choose 3 distinct qualifications when available, prioritizing degree with alternatives, minimum years and required technical expertise. Keep these separate from highlights. If fewer exist return only supported rows.',
  'Return JSON {"title":"","company":"","location":"","workMode":"","employmentType":"","salary":"","skills":[],"highlights":["R3"],"qualifications":["R8"]}. Only use IDs from this input.'
 ].join(' ');
 const result=await ask(provider,prompt,{candidates,rows},'posting');
 const list=k=>[...new Set((Array.isArray(result[k])?result[k]:[]).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()))];
 const sources=Object.create(null),skills=[];
 for(const skill of list('skills')){
  if(/^(?:notebooks?|pipelines?|tools|reports?|dashboards?|insurance|claims|sales|finance|operations|underwriting|reinsurance|business partners|data|technical skills|problem.solving|analytics)$/i.test(skill)||skill.length>60||skill.split(/\s+/).length>6||/^(?:and|the|or|of|it|a|company|experience|skills|requirements|hybrid|remote|onsite|full.time|job|years?|constructor|prototype|__proto__)$/i.test(skill)||!/[A-Za-z]/.test(skill))continue;
  const re=new RegExp('(?<![a-zA-Z0-9])'+skill.replace(/[.*+?^$()|[\]\\]/g,'\\$&')+'(?![a-zA-Z0-9+#])','i');
  const canonical=Object.entries(match.forms(skill)).find(([,form])=>form.toLowerCase()===skill.toLowerCase())?.[0];
  for(const row of rows){
   if(/benefits|perks|employment policy|what we offer/i.test(row.section)||/vacation|401k|salary|sponsorship|paid holidays/i.test(row.text))continue;
   const exact=re.exec(row.text)?.[0]||(canonical&&match.forms(row.text)[canonical]);
   if(!exact||canonical&&!match.detect(row.text).includes(canonical))continue;
   if(!skills.some(k=>k.toLowerCase()===exact.toLowerCase()||canonical&&match.detect(k).includes(canonical))){
    skills.push(exact);sources[exact]=row.text;
   }
   break;
  }
  if(skills.length===20)break;
 }
 // Resolve IDs to source text. Older responses may contain literal quotes.
 const keyOf=v=>v.toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}+#]+/gu,' ').trim();
 function select(key,valid){
  const output=[],seen=new Set();
  for(const v of list(key)){
   const row=rows.find(r=>r.id===v||keyOf(r.text)===keyOf(v));
   if(!row||!valid(row)||seen.has(keyOf(row.text)))continue;
   seen.add(keyOf(row.text));output.push(row.text);
   if(output.length===3)break;
  }
  return output;
 }
 const qualifications=select('qualifications',r=>!/benefits|perks|employment policy|what we offer/i.test(r.section)&&!/^(?:we offer|our company)/i.test(r.text));
 const highlights=select('highlights',r=>!qualifications.includes(r.text)&&!/\b(?:salary|compensation)\b|[$€£₹]\s*\d/i.test(r.text));
 const details={};
 for(const key of fields){
  const value=typeof result[key]==='string'?result[key].trim():'';
  const quoted=rows.some(r=>r.text.includes(value)&&
    (key!=='location'||/location|based in|work in|office in|located in|worksite/i.test(r.text))&&
    (key!=='title'||r.text===value||/position|role|job title/i.test(r.text))&&
    (key!=='company'||/company|employer|hiring organization/i.test(r.text))&&
    (key!=='salary'||/salary|compensation|pay range|base pay|per year|per hour/i.test(r.text))&&
    (key!=='workMode'||!/\bno\b|not |remote access|hybrid cloud|remote support/i.test(r.text)));
  let valid=value.length>0&&value.length<=200&&(candidates[key]===value||quoted);
  if(key==='workMode')valid=valid&&/^(?:(?:fully|partially) )?(?:remote|hybrid|on[- ]?site|in[- ]office|telecommute)$/i.test(value);
  if(key==='salary')valid=valid&&(candidates.salary===value||rows.some(r=>r.text.includes(value)&&!/\d.*(?:to|[-–—]).*\d/.test(r.text.replace(value,''))&&!/\d\s*[kK]?\s*(?:to|[-–—])\s*[$€₹£]?\d/.test(r.text.replace(value,'1'))))&&/\d/.test(value)&&/[$₹£€]|USD|INR|CAD|AUD|GBP|EUR/i.test(value)&&(!candidates.salary||value===candidates.salary);
  if(key==='employmentType')valid=valid&&/full.time|part.time|intern|contract|temporary|permanent|freelance|seasonal|casual/i.test(value);
  details[key]=valid?value:'';
 }
 if(!skills.length&&!qualifications.length&&!highlights.length&&!Object.values(details).some(Boolean))throw failure('No verified posting details.');
 return {provider,details,skills,jobSources:sources,qualifications,highlights};
 });
}
module.exports={generateCoverLetterWithAI,analyzeJobWithAI};
