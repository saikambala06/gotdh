(()=>{
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sections={personal:'Personal info',summary:'Summary',skills:'Skills',experience:'Work experience',projects:'Projects',education:'Education',certifications:'Certifications',languages:'Languages',achievements:'Achievements',publications:'Publications'};
const keys=Object.keys(sections);
const schema={
 personal:{name:'Name',email:'Email',phone:'Phone',location:'Location',linkedin:'LinkedIn URL',portfolio:'Portfolio / website URL'},
 experience:{role:'Job title',company:'Company',location:'Location',startDate:'Start date',endDate:'End date',current:'Current role'},
 education:{degree:'Degree',field:'Field of study',school:'School',location:'Location',startDate:'Start date',endDate:'End date',current:'Currently studying',description:'Details'},
 projects:{name:'Project name',link:'Project URL',description:'Description'},
 publications:{title:'Title',link:'Link',date:'Date'},
 certifications:{name:'Certification',issuer:'Issuer',date:'Date'}
};
const nouns={experience:'role',skills:'skill',projects:'project',education:'education entry',certifications:'certification',languages:'language',achievements:'achievement',publications:'publication'};
let data,key='personal',timer,revision=0,saved=0,writing=null;
function status(s,error=false){$('state').textContent=s;$('state').classList.toggle('error',error)}
function payload(){
 const body={title:data.title.trim(),skillGroups:data.skillGroups};
 for(const k of keys)body[k]=data[k];
 body.experience=data.experience.map(({points,...v})=>({...v,description:points.map(x=>x.trim()).filter(Boolean).join('\n')}));
 for(const k of ['skills','languages','achievements'])body[k]=[...new Set(data[k].map(x=>x.trim()).filter(Boolean))];
 return body;
}
async function flush(){
 clearTimeout(timer);
 if(writing)return writing;
 if(revision===saved)return;
 writing=(async()=>{
  while(saved!==revision){
   const version=revision,body=payload();
   if(!body.title)throw Error('Enter a resume name.');
   status('Saving…');
   await api.put('/api/resumes/'+data._id,body);
   saved=version;
  }
  status('Saved');
 })();
 try{await writing}finally{writing=null}
}
function changed(){
 revision++;status('Unsaved changes');steps();
 clearTimeout(timer);timer=setTimeout(()=>flush().catch(e=>status(e.message,true)),700);
}
window.addEventListener('beforeunload',e=>{if(revision!==saved){e.preventDefault();e.returnValue=''}});
function steps(){
 const body=payload();
 const filled=v=>typeof v==='string'?!!v.trim():!!v&&Object.values(v).some(t=>typeof t==='string'&&t.trim());
 const counts=keys.map(k=>Array.isArray(body[k])?body[k].filter(filled).length:+filled(body[k]));
 const n=counts.filter(Boolean).length;
 const offset=$('steps')?.scrollLeft||0;
 $('sections').innerHTML='<div class="stat-label">Completeness · '+n*10+'%</div><progress max="10" value="'+n+'"></progress><p class="hint">'+(10-n)+' of 10 sections empty</p><div id="steps">'+keys.map((k,i)=>'<button class="step '+(k===key?'active':'')+'" data-step="'+k+'"><i>'+(counts[i]?'✓':i+1)+'</i>'+sections[k]+'<span>'+(i>1&&counts[i]?counts[i]:'')+'</span></button>').join('')+'</div>';
 $('steps').scrollLeft=offset;
}
function input(path,label,value='',area=false,disabled=false){
 const attrs=' class="field" data-path="'+path+'" '+(disabled?' disabled':'');
 return '<label><span class="label">'+label+'</span>'+(area?'<textarea rows="6"'+attrs+'>'+esc(value)+'</textarea>':'<input'+attrs+' value="'+esc(value)+'">')+'</label>';
}
function group(v,prefix){
 return '<div class="form-grid">'+Object.entries(schema[key]).map(([k,label])=>k==='current'?'<label class="label"><input type="checkbox" data-path="'+prefix+'.current" '+(v.current?'checked':'')+'> '+label+'</label>':input(prefix+'.'+k,label,v[k],k==='description',k==='endDate'&&v.current)).join('')+'</div>';
}
function button(label,action,cls='btn btn-ghost'){return '<button class="'+cls+'" data-action="'+action+'">'+label+'</button>'}
function draw(){
 steps();$('heading').textContent=sections[key];
 const idx=keys.indexOf(key);
 const prev=keys[idx-1],next=keys[idx+1];
 $('navigation').innerHTML=(prev?'<button class="btn btn-ghost" data-step="'+prev+'">← '+sections[prev]+'</button>':'<span></span>')+(next?'<button class="btn btn-primary" data-step="'+next+'">'+sections[next]+' →</button>':'');
 const v=data[key];
 let html='';
 if(key==='skills'){SkillGroups.mount($('fields'),data.skillGroups,(groups,skills)=>{data.skills=skills;changed()});return}
 if(key==='personal')html='<div class="card block">'+group(v,key)+'</div>';
 else if(key==='summary')html='<div class="card block">'+input('summary','Professional summary',v,true)+'<p class="hint" id="words"></p></div>';
 else {
  html=v.map((item,i)=>{
   const path=key+'.'+i;
   const remove=button('Remove','remove:'+i,'remove');
   if(!schema[key])return '<div class="line">'+input(path,nouns[key]+' '+(i+1),item,key==='achievements').replace('<label>','<label class="grow">')+remove+'</div>';
   let body='<div class="actions"><h3 class="grow">'+(key==='experience'&&!i?'Most recent':sections[key]+' '+(i+1))+'</h3>'+(i?button('Move up','up:'+i):'')+remove+'</div>'+group(item,path);
   if(key==='experience')body+='<h3 style="margin-top:22px">Bullet points</h3>'+item.points.map((line,j)=>'<div class="line">• <textarea aria-label="Bullet '+(j+1)+'" class="field bullet" rows="2" data-path="'+path+'.points.'+j+'">'+esc(line)+'</textarea>'+button('×','drop:'+i+':'+j,'remove')+'</div>').join('')+button('+ Add bullet','bullet:'+i);
   return '<div class="card block">'+body+'</div>';
  }).join('')+'<div style="margin-top:16px">'+button('+ Add '+nouns[key],'add')+'</div>';
 }
 $('fields').innerHTML=html;words();
}
function words(){if($('words'))$('words').textContent=(data.summary.match(/\S+/g)||[]).length+' words · Focus on your strongest relevant results.'}
$('fields').oninput=e=>{
 const path=e.target.dataset.path;if(!path)return;
 const parts=path.split('.'),name=parts.pop(),obj=parts.reduce((a,k)=>a[k],data);
 obj[name]=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(name==='current'){if(obj.current)obj.endDate='';draw()}
 words();changed();
};
$('name').oninput=e=>{data.title=e.target.value;changed()};
$('editor').onclick=async e=>{
 const {step,action}=e.target.dataset;
 try{
  if(step){key=step;history.replaceState(null,'','?resumeId='+data._id+'&section='+key);draw();window.scrollTo(0,0);return}
  if(action){
   const [op,a,b]=action.split(':'),i=Number(a),list=data[key];
   if(op==='add')list.push(key==='experience'?{points:['']}:schema[key]?{}:'');
   if(op==='remove'){if(!confirm('Remove this entry?'))return;list.splice(i,1)}
   if(op==='up')[list[i-1],list[i]]=[list[i],list[i-1]];
   if(op==='drop')list[i].points.splice(Number(b),1);
   if(op==='bullet')list[i].points.push('');
   changed();draw();
   if(op==='add'||op==='bullet'){
    const target=op==='add'?key+'.'+(list.length-1):key+'.'+i+'.points.'+(list[i].points.length-1);
    $('fields').querySelector('[data-path^="'+target+'"]')?.focus();
   }
   return;
  }
  if(e.target.tagName!=='BUTTON')return;
  await flush();
  switch(e.target.id){
   case 'back':location.href='/resumes.html';break;
   case 'save':status('Saved');break;
   case 'word':saveResumeDocx(payload(),data.title);break;
   case 'pdf':location.href='/api/resumes/'+data._id+'/download-pdf';break;
   case 'tailor':location.href='/studio.html?resumeId='+data._id;break;
   case 'star':await api.put('/api/resumes/'+data._id,{isDefault:true});$('star').textContent='★ Default';break;
  }
 }catch(err){status(err.message,true)}
};
async function init(){
 if(!await requireSession())return;
 const qp=new URLSearchParams(location.search),id=qp.get('resumeId');
 if(id){
  data=(await api.get('/api/resumes/'+encodeURIComponent(id))).resume;
  for(const k of keys)data[k]??=k==='personal'?{}:k==='summary'?'':[];
  if(!data.skillGroups?.length)data.skillGroups=SkillGroups.group(data.skills);
  data.experience.forEach(e=>e.points=(e.description||'').split(/\n|[•▪]/).map(t=>t.trim()).filter(Boolean));
  $('library').hidden=true;$('editor').hidden=false;$('name').value=data.title;
  $('star').textContent=data.isDefault?'★ Default':'☆ Make default';
  if(keys.includes(qp.get('section')))key=qp.get('section');
  draw();status('Saved');return;
 }
 const {resumes}=await api.get('/api/resumes');
 $('count').textContent=resumes.length+' saved · Choose a resume to edit or tailor.';
 $('list').innerHTML=resumes.map((r,i)=>'<div class="row"><span class="file">CV</span><div class="grow"><b>'+esc(r.title)+'</b> '+(r.isDefault?'<span class="badge badge-success">Default</span>':'')+'<div class="hint">Updated '+new Date(r.updatedAt).toLocaleDateString()+'</div></div><a class="btn btn-primary" href="?resumeId='+r._id+'">Edit</a><a class="btn btn-ghost" href="/studio.html?resumeId='+r._id+'">Tailor</a><button class="btn btn-ghost" data-word="'+i+'">DOCX</button><a class="btn btn-ghost" href="/api/resumes/'+r._id+'/download-pdf">PDF</a><button class="remove" data-del="'+i+'">Delete</button></div>').join('')||'<div class="block">Import a resume or start with an empty one.</div>';
 $('list').onclick=async e=>{
  const {word,del}=e.target.dataset;
  if(word!=null)return saveResumeDocx(resumes[word],resumes[word].title);
  if(del!=null&&confirm('Delete this resume permanently?')){
   try{await api.del('/api/resumes/'+resumes[del]._id);location.reload()}catch(err){$('error').textContent=err.message}
  }
 };
 $('new').onclick=async()=>{
  try{const {resume}=await api.post('/api/resumes',{title:'New resume',prefillFromProfile:true});location.href='?resumeId='+resume._id}catch(err){$('error').textContent=err.message}
 };
}
init().catch(e=>$('error').textContent=e.message);
})();
