'use strict';
const statusText=text=>$('status').textContent=text;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let incoming={},records=[],original,draft,changes=[],version=0;
function job(){
 return {title:$('title').value,company:$('company').value,location:$('city').value,workMode:$('mode').value,description:$('jd').value,aiSkills:$('jd').value===incoming.jobDescription?incoming.aiSkills:undefined,extra:$('jd').value===incoming.jobDescription?incoming.extra:[]};
}
let snapshot,marks;
const levelHints={
 light:'Polish the summary, prioritize up to 3 skills and refine one bullet per role.',
 balanced:'Align the summary, prioritize up to 8 skills and rewrite up to 3 bullets per role.',
 deep:'Prioritize up to 20 skills and review the strongest work examples across roles, up to 22 bullets total.'
};
function updateHint(){$('depthHint').textContent=levelHints[$('level').value]}
$('level').addEventListener('change',updateHint);updateHint();
function rememberEdits(){
 if(!snapshot)snapshot=structuredClone({draft,changes,marks});
 $('download').disabled=true;
}
function finishEdit(cancel){
 if(cancel&&snapshot)({draft,changes,marks}=snapshot);
 snapshot=null;version++;render();
 $('editor').scrollIntoView({block:'start'});
}
$('jd').oninvalid=()=>$('posting').hidden=false;
function targetOf(r,c){
 return c.field==='experience'?[r.experience[c.index],'description']:[r,c.field];
}
function apply(r,list,verify=false){
 if(verify&&list.some(c=>{
  const [target,key]=targetOf(r,c);
  return JSON.stringify(target[key])!==JSON.stringify(c.before);
 })&&!confirm('Replace manual edits in the selected sections?'))return false;
 for(const c of list){
  const [target,key]=targetOf(r,c);
  target[key]=structuredClone(c.after);
  if(key==='skills')r.skillGroups=SkillGroups.group(r.skills,r.skillGroups);
 }
 return true;
}
function decide(list,accept,verify=true){
 if(accept&&!apply(draft,list,verify))return;
 if(accept)for(const c of list){
  if(c.field==='summary')marks.summary=c.after;
  if(c.field==='skills')marks.skills=new Set(c.featured||c.after.filter(k=>!c.before.includes(k)));
  if(c.field==='experience'){
   const old=c.before.split('\n').map(norm);
   marks.roles[c.index]=c.after.split('\n').map(norm).filter(Boolean).map(line=>!old.includes(line));
  }
 }
 $('analysis').querySelectorAll('details[open]').forEach(d=>d.open=false);
 changes=changes.filter(c=>!list.includes(c));version++;render();
 statusText('');
}
function editingView(active){
 $('job').hidden=active;$('depthHint').hidden=active;
 $('status').textContent='';
 if(!active)$('posting').hidden=!!incoming.jobDescription&&incoming.jobDescription.length>=30;
 $('returnJob').hidden=!active;
 $('status').hidden=active;
 $('controls').hidden=true;
}
$('returnJob').onclick=()=>{if(snapshot)finishEdit(true);editingView(false);$('job').scrollIntoView({block:'start'})};
$('all').onclick=()=>{
 decide(changes,true,false);
 editingView(true);
 $('editor').scrollIntoView({block:'start'});
};
function analyze(){
 if(!draft)return;
 const j=job(),a=SKVKMatch.assess(draft,j),b=SKVKMatch.assess(original,j);
 $('all').hidden=!changes.length;
 $('all').disabled=!changes.length;
 $('all').textContent=changes.length?'Apply all ('+changes.length+')':'Apply all';
 const projected=structuredClone(draft);apply(projected,changes);
 const preview=changes.length?SKVKMatch.assess(projected,j).total:null;
 const delta=a.total==null||b.total==null?null:Math.round((a.total-b.total)*10)/10;
 const progress=delta==null?'':' · '+(delta>0?'+':'')+delta+' pts · Goal '+Math.min(100,Math.round((b.total+15)*10)/10);
 const open=[...$('analysis').querySelectorAll('details[open]')].map(x=>x.dataset.label);
 let chips=[...a.matched,...a.missing].map(k=>{
  const evidence=a.evidence[k];
  return '<details><summary><span class="chip '+(evidence?'':'gap')+'">'+(evidence?'✓ ':'Missing · ')+esc(k)+'</span></summary><div class="note">'+esc(a.jobSources[k])+(evidence?'\n'+esc(evidence.label)+(evidence.related?' (related evidence)':'')+' • '+esc(evidence.line):'\nAdd only if supported by your experience.')+'</div></details>';
 }).join('');
 if(a.otherSkills.length)chips+='<details><summary>Other posting terms excluded from keyword coverage ('+a.otherSkills.length+')</summary><div class="note">'+esc(a.otherSkills.join(' · '))+'</div></details>';
 $('analysis').innerHTML='<div class="score" aria-live="polite"><div><h2>Match score & analysis</h2><small>ATS estimate · Original '+(b.total??'—')+progress+(preview!=null?' · If applied '+preview:'')+'</small></div><b id="currentScore">'+(a.total??'—')+'</b></div><h2>'+esc(j.title||'Target role')+'</h2><div class="note">'+esc([j.company,j.location,j.workMode].filter(Boolean).join(' · '))+'</div>'+
 a.rows.map(x=>'<details data-label="'+x.label+'" '+(open.includes(x.label)?'open':'')+'><summary><span>'+x.label+'</span>'+(x.value==null?'—':Math.round(x.value*100)+'% <meter value="'+x.value+'"></meter>')+'</summary><div class="note">'+esc(x.detail)+'</div>'+(x.label==='Hard skills'?chips:'')+'</details>').join('')+
 '<p class="note">Based on detected requirements and resume quality. Unscored checks are excluded. Click a skill to see its source.</p>';
}
let layoutId=0,layoutTimer;
function preview(delay=0){
 if(!draft)return;
 const id=++layoutId, paper=$('paper'),template='Classic';
 clearTimeout(layoutTimer);
 paper.setAttribute('aria-busy','true');
 if(paper.dataset.template!==template)paper.textContent='Preparing '+template+' pages…';
 layoutTimer=setTimeout(async()=>{
  try{
   const layout=await request('resumes/export',{...payload(),format:'layout'});
   if(id!==layoutId)return;
   if(layout.template!==template)throw Error('Update the server to support this template.');
   const pages=document.createElement('div');
   await renderPaper(layout,pages,highlight);
   if(id!==layoutId)return;
   paper.replaceChildren(...pages.childNodes);paper.dataset.template=template;
  }catch(e){
   if(id!==layoutId)return;
   paper.textContent='Preview unavailable. '+e.message+' ';
   const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>preview();paper.append(retry);
  }finally{if(id===layoutId)paper.setAttribute('aria-busy','false')}
 },delay);
}
const parts={personal:'Contact',summary:'Summary',skills:'Skills',experience:'Work experience',education:'Education',projects:'Projects',certifications:'Certifications',achievements:'Achievements',publications:'Publications',languages:'Languages'};
const norm=v=>String(v||'').replace(/^[•▪*-]\s*/,'').replace(/\s+/g,' ').trim();
function highlight(b){
 if(b.type==='section')return false;
 if(b.part==='summary')return !!draft.summary&&(draft.summary===marks.summary||!original.summary);
 if(b.part==='experience'&&b.type==='bullet'){
  const lines=(draft.experience[b.entry]?.description||'').split(/\n|[•▪]/).map(norm).filter(Boolean);
  return !!marks.roles[b.entry]?.[lines.indexOf(norm(b.source))];
 }
 if(b.part==='skills'&&b.type==='skill'){
  return draft.skills.filter(k=>marks.skills.has(k));
 }
 return false;
}
function changed(){version++;analyze();preview(220)}
function make(parent,tag,text,cls){
 const el=document.createElement(tag);el.textContent=text||'';el.className=cls||'';parent.append(el);return el;
}
function editPart(part,entry=-1,source=''){
 rememberEdits();
 const fields=$('fields');fields.replaceChildren();$('controls').hidden=false;
 $('part').replaceChildren();
 for(const [key,label] of Object.entries({...parts,targetTitle:'Target role'})){
  if(['personal','skills','experience','summary','targetTitle'].includes(key)||draft[key]?.length)$('part').add(new Option(label,key,false,key===part));
 }
 function field(parent,obj,key,label,multi=false){
  const wrap=make(parent,'label',label,multi?'wide':'');
  const input=make(wrap,multi?'textarea':'input');input.value=obj[key]||'';
  input.oninput=()=>{obj[key]=input.value;changed()};return input;
 }
 function rows(parent,items,label,save,multi,flags){
  const box=make(parent,'div','','wide rows');make(box,'b',label);
  const list=make(box,'div');
  function draw(){
   list.replaceChildren();
   items.forEach((v,i)=>{
    const row=make(list,'div','','item');make(row,'span','•');
    const el=make(row,multi?'textarea':'input');el.value=v;el.setAttribute('aria-label',label+' '+(i+1));
    el.oninput=()=>{items[i]=el.value;save(items,flags);changed()};
    const remove=make(row,'button','×');remove.setAttribute('aria-label','Remove '+label+' '+(i+1));
    remove.onclick=()=>{items.splice(i,1);flags?.splice(i,1);save(items,flags);changed();draw()};
   });
  }
  draw();
  make(box,'button',multi?'+ Add bullet':'+ Add skill').onclick=()=>{items.push('');flags?.push(true);draw();list.lastChild.children[1].focus()};
 }
 if(part==='personal')for(const k of ['name','location','email','phone','linkedin','portfolio'])field(fields,draft.personal,k,k);
 else if(part==='summary'||part==='targetTitle')field(fields,draft,part,part==='summary'?'Summary':'Target role',part==='summary');
 else if(part==='skills')rows(fields,[...draft.skills],'Skills',(items,flags)=>{
  marks.skills=new Set(items.filter((k,i)=>flags[i]&&k.trim()).map(k=>k.trim()));
  draft.skills=[...new Set(items.map(s=>s.trim()).filter(Boolean))];draft.skillGroups=SkillGroups.group(draft.skills,draft.skillGroups);
 },false,draft.skills.map(k=>marks.skills.has(k)));
 else if(part==='experience'){
  draft.experience.forEach((e,i)=>{
   const card=make(fields,'div','','wide roleCard');
   make(card,'b',i?'Experience '+(i+1):'Most recent');
   make(card,'button','Remove','remove').onclick=()=>{
    draft.experience.splice(i,1);marks.roles.splice(i,1);changes=changes.filter(c=>c.field!=='experience');changed();$('changes').replaceChildren();editPart(part);
   };
   for(const [key,label] of [['role','Job title'],['company','Company'],['location','Location'],['startDate','Start date']])field(card,e,key,label);
   const end=field(card,e,'endDate','End date');end.disabled=!!e.current;
   const current=make(card,'label','Current role'),check=make(current,'input');check.type='checkbox';check.checked=!!e.current;
   check.onchange=()=>{end.disabled=e.current=check.checked;changed()};
   const bullets=(e.description||'').split(/\n|[•▪]/).map(norm).filter(Boolean);
   const flags=bullets.map((_,n)=>!!marks.roles[i]?.[n]);
   rows(card,bullets,'Bullet points',items=>{
    e.description=items.join('\n');
    marks.roles[i]=items.flatMap((v,n)=>v.split(/\n|[•▪]/).filter(s=>norm(s)).map((_,j)=>flags[n]||j>0));
   },true,flags);
   if(i===entry){
    const n=bullets.indexOf(norm(source));
    (card.querySelectorAll('textarea')[n]||card.querySelector('input')).focus();
   }
  });
  make(fields,'button','+ Add experience').onclick=()=>{draft.experience.push({description:''});marks.roles.push([]);changed();editPart(part,draft.experience.length-1)};
 }else for(const [i,item] of draft[part].entries()){
  if(typeof item==='string'){field(fields,draft[part],i,parts[part]+' '+(i+1),true);continue}
  make(fields,'b',parts[part]+' '+(i+1),'wide');
  for(const key of Object.keys(item))if(key!=='_id'&&typeof item[key]==='string')field(fields,item,key,key.replace(/[A-Z]/g,x=>' '+x),key==='description');
  if('current' in item){const el=make(make(fields,'label','Current'),'input');el.type='checkbox';el.checked=item.current;el.onchange=()=>{item.current=el.checked;changed()} }
 }
}
$('done').onclick=()=>finishEdit(false);
$('cancel').onclick=()=>finishEdit(true);
$('part').onchange=()=>editPart($('part').value);
$('paper').classList.add('editing');
$('paper').onclick=e=>{
 if(!e.target.dataset.part)return;
 const {part,entry,source}=e.target.dataset;
 editPart(part,Number(entry),source);$('controls').scrollIntoView({block:'start'});
};
function render(){
 snapshot=null;
 $('controls').hidden=true;$('download').disabled=false;preview();
 analyze();
 $('changes').replaceChildren();
 changes.forEach(c=>{
  const box=document.createElement('div');box.className='change';
  const text=v=>esc(Array.isArray(v)?v.join(', '):v);
  const diff=c.bullets?c.bullets.map(x=>(x.before!==x.after?'<del>'+text(x.before)+'</del>':'')+'<ins>Bullet '+x.position+' · '+text(x.after)+'</ins>').join(''):'<del>'+text(c.before)+'</del><ins>'+text(c.after)+'</ins>';
  box.innerHTML='<b>'+esc(c.why)+'</b>'+diff+'<button class="solid">Accept</button> <button>Reject</button>';
  box.onclick=e=>{if(e.target.tagName==='BUTTON')decide([c],e.target.classList.contains('solid'))};
  $('changes').append(box);
 });
}
function reset(){
 editingView(false);

 original=structuredClone(records.find(r=>r._id===$('source').value));
 original.targetTitle??="";original.personal??={};original.experience??=[];
 original.skills=[...new Set([...(original.skills||[]),...(original.skillGroups||[]).flatMap(g=>g.items)])];
 draft=structuredClone(original);marks={skills:new Set(),roles:original.experience.map(()=>null),summary:null};changes=[];version++;render();
 statusText('Edit directly or request suggestions. Only accepted edits and your own changes are exported.');
}
async function busy(button,fn){
 button.disabled=true;
 try{await fn()}catch(e){statusText(e.message);}finally{button.disabled=false}
}
$('job').onsubmit=e=>{
 e.preventDefault();if(!draft)return;if(snapshot)finishEdit(true);
 const j=job(),v=++version;
 busy($('job').querySelector('button'),async()=>{
  changes=[];$('changes').replaceChildren();analyze();
  statusText('Reviewing your source resume against this posting…');
  const result=await request('resumes/'+original._id+'/tailor',{jobDescription:j.description,jobTitle:j.title,company:j.company,location:j.location,tailoringLevel:$('level').value,aiSkills:j.aiSkills,extra:j.extra,confirmedSkills:j.description===incoming.jobDescription?incoming.confirmed:[]});
  if(v!==version)return statusText('Resume or job changed. Run tailoring again.');
  changes=result.changes;render();$('posting').hidden=!!incoming.jobDescription;
  statusText(result.notice+' '+changes.length+(changes.length===1?' suggestion':' suggestions')+' to review.');
 });
};
$('source').onchange=reset;
$('reset').onclick=()=>{if(draft)reset()};
$('job').oninput=e=>{if(e.target.id!=='source'){if(snapshot)snapshot.changes=[];version++;changes=[];$('changes').replaceChildren();analyze()}};
$('library').onclick=()=>window.open(base+'/resumes.html','_blank','noopener');
const payload=()=>({resumeData:draft,options:{template:'Classic'}});
$('download').onclick=()=>{
 if(!draft)return;
 // Same-origin child tabs inherit a copy of session storage on open.
 const key='export-'+crypto.randomUUID();
 try{
  sessionStorage.setItem(key,JSON.stringify({resume:draft,company:job().company}));
  if(!window.open('templates.html#'+key,'_blank'))statusText('Allow new tabs for Studio to open the template gallery.');
 }catch{statusText('Could not open this draft. Check browser storage permissions.')}
 finally{sessionStorage.removeItem(key)}
};
async function init(){
 if(ext){
  base=((await chrome.storage.sync.get('apiBase')).apiBase||'http://localhost:4000').replace(/\/$/,'');
  const key=location.hash.slice(1);
  if(key){incoming=(await chrome.storage.session.get(key))[key]||{};await chrome.storage.session.remove(key);sessionStorage.setItem('posting',JSON.stringify(incoming));history.replaceState(null,'',location.pathname)}
  else incoming=JSON.parse(sessionStorage.getItem('posting')||'{}');
 }else{
  const id=new URLSearchParams(location.hash.slice(1)).get('jobId');
  if(id){
   const {job}=await request('jobs/'+encodeURIComponent(id));
   incoming={...job,jobId:id,jobTitle:job.title,jobDescription:job.notes};
  }
  incoming.resumeId=new URLSearchParams(location.search).get('resumeId');
 }
 records=(await request('resumes')).resumes;
 if(!records.length)throw Error('Add a resume in My resumes first.');
 for(const r of records)$('source').add(new Option(r.title,r._id));
 $('source').value=(records.find(r=>r._id===incoming.resumeId)||records.find(r=>r.isDefault)||records[0])._id;
 for(const [id,key] of Object.entries({title:'jobTitle',company:'company',city:'location',mode:'workMode',jd:'jobDescription'}))$(id).value=incoming[key]||'';
 reset();
}
init().catch(e=>statusText(e.message));
