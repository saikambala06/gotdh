'use strict';
let resume,template,revision=0,timer;
const message=text=>{$('message').hidden=!text;$('message').textContent=text};
const resize=()=>{
 $('viewer').style.setProperty('--header',document.querySelector('header').offsetHeight+'px');
 $('paper').style.width=Math.min(840,$('canvas').clientWidth-24)*Number($('zoom').value)/100+'px';
 $('scale').textContent=$('zoom').value+'%';
};
$('zoom').oninput=resize;
window.addEventListener('resize',resize);
$('back').onclick=()=>{window.opener?.focus();window.close()};
$('choose').onclick=()=>{
 revision++;clearTimeout(timer);message('');
 $('viewer').hidden=true;$('gallery').hidden=false;
 document.title='Choose a template · SKVK';
};
function settings(){
 return {template,font:$('font').value,size:Number($('size').value),spacing:Number($('spacing').value)/100,fixed:true};
}
const render=(options,format='layout')=>request('resumes/export',{resumeData:resume,format,options},format!=='layout');
function preview(){
 const id=++revision;
 clearTimeout(timer);message('');
 $('leading').textContent=settings().spacing.toFixed(2);
 $('count').textContent='Updating…';
 $('pdf').disabled=$('docx').disabled=true;
 timer=setTimeout(async()=>{
  try{
   const layout=await render(settings()),buffer=document.createElement('div');
   await renderPaper(layout,buffer);
   if(id!==revision)return;
   $('paper').replaceChildren(...buffer.childNodes);
   $('count').textContent=layout.pages.length===1?'1 page':layout.pages.length+' pages';
   $('pdf').disabled=$('docx').disabled=false;
  }catch(e){if(id===revision){$('count').textContent='Preview unavailable';message(e.message)}}
 },140);
}
for(const key of ['font','spacing','size'])$(key).oninput=preview;
function select(name,layout){
 template=name;document.title=name+' · Resume Studio';
 $('gallery').hidden=true;$('viewer').hidden=false;
 $('design').textContent=name;$('font').value=layout.style.font;
 $('size').value=layout.size;$('spacing').value=Math.round(layout.spacing*100);
 $('zoom').value=100;$('canvas').scrollTop=0;$('paper').replaceChildren();
 resize();preview();
}
async function thumbnail(name){
 const button=document.createElement('button'),thumb=document.createElement('div'),caption=document.createElement('div');
 button.className='card';thumb.className='thumb';caption.className='caption';
 caption.textContent=name;button.append(thumb,caption);$('cards').append(button);
 async function load(){
  button.disabled=true;thumb.textContent='Preparing preview…';
  try{
   const layout=await render({template:name});
   thumb.replaceChildren();
   await renderPaper({...layout,pages:layout.pages.slice(0,1)},thumb);
   const info=document.createElement('span');info.textContent=layout.pages.length===1?'1 page ↗':layout.pages.length+' pages ↗';
   caption.append(info);button.onclick=()=>select(name,layout);
  }catch(e){thumb.textContent='Retry preview';button.title=e.message;button.onclick=load}
  finally{button.disabled=false}
 }
 await load();
}
for(const format of ['pdf','docx'])$(format).onclick=async()=>{
 const button=$(format),id=revision;
 button.disabled=true;message('');
 try{
  const file=await render(settings(),format);
  if(id!==revision)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download=($('filename').value.trim().replace(/[\\/:*?"<>|]/g,'_').replace(/\.(pdf|docx)$/i,'')||'Resume')+'.'+format;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }catch(e){message(e.message)}finally{if(id===revision)button.disabled=false}
};
async function init(){
 const key=location.hash.slice(1);
 const data=key.startsWith('export-')&&JSON.parse(sessionStorage.getItem(key));
 if(!data?.resume)throw Error('Open Download from Resume Studio to load your draft.');
 resume=data.resume;
 if(ext)base=((await chrome.storage.sync.get('apiBase')).apiBase||'http://localhost:4000').replace(/\/$/,'');
 $('filename').value=[resume.personal?.name||'Resume',data.company].filter(Boolean).join('_').replace(/\s+/g,'_');
 for(const {font} of Object.values(resumeDesigns))$('font').add(new Option(font,font));
 for(let n=8.5;n<=13;n+=.5)$('size').add(new Option(n+' pt',n));
 const queue=Object.keys(resumeDesigns);
 async function worker(){while(queue.length)await thumbnail(queue.shift())}
 await Promise.all([worker(),worker()]);
}
init().catch(e=>message(e.message));
