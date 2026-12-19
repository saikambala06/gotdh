const PDF=require('pdfkit'),Zip=require('jszip'),path=require('node:path');
const presets=require('../public/js/designs');
const files={
 'Crimson Text':['crimson-text-latin-400-normal.ttf','crimson-text-latin-700-normal.ttf'],
 'Times New Roman':['LiberationSerif-Regular.ttf','LiberationSerif-Bold.ttf'],
 'Latin Modern Roman':['lmroman10-regular.otf','lmroman10-bold.otf'],
 Inter:['Inter_400Regular.ttf','Inter_700Bold.ttf'],
 'Zilla Slab':['zilla-slab-latin-400-normal.ttf','zilla-slab-latin-700-normal.ttf'],
 'Source Sans Pro':['source-sans-pro-latin-400-normal.ttf','source-sans-pro-latin-700-normal.ttf'],
 Arial:['LiberationSans-Regular.ttf','LiberationSans-Bold.ttf']
};
const W=595.28,H=841.89;
const join=a=>a.filter(Boolean).join(' | ');
const clean=s=>String(s||'').replace(/[\x00-\x20\u00a0]+/g,' ').trim();
const dates=e=>[e.startDate,e.current?'Present':e.endDate].filter(Boolean).join(' – ');
function content(r,s){
 const p=r.personal||{},rows=[];let part='personal',entry=-1;
 function add(type,text,right='',date=''){
  for(const line of String(text||'').split(/\n/)){
   if(clean(line))rows.push({part,entry,type,text:clean(line),right:clean(right),date:clean(date)});
   else if(right||date)rows.push({part,entry,type,text:clean(right||date)});
   right=date='';
  }
 }
 add('name',p.name||r.title||'Resume');
 if(s.professional)add('contact',join([p.phone&&'Phone: '+p.phone,p.email&&'Email: '+p.email,p.location,p.linkedin,p.portfolio]));
 else{
 add('contact',join([p.location,p.email,p.phone]));
 add('contact',join([p.linkedin,p.portfolio]));}
 if(r.targetTitle){part='targetTitle';add('contact',String(r.targetTitle).replace(/^target role\s*[·:.\-]\s*/i,''))}
 const section=name=>add('section',s.columns?name:name.toUpperCase());
 part='summary';
 if(r.summary){section(s.professional?'Professional Summary':s.columns?'Profile':'Summary');add('body',r.summary)}
 part='skills';
 if(r.skills?.length){
  section(s.professional||s.columns?'Technical Skills':'Skills');
  const groups=require('../public/js/groups').group(r.skills,r.skillGroups);
  if(s.columns){
   for(let i=0;i<groups.length;i+=3)rows.push({part,type:'grid',text:'',cells:groups.slice(i,i+3).map(g=>[clean(g.name),clean(g.items.join(', '))])});
  }else for(const g of groups)add('skill',g.name+': '+g.items.join(', '));
 }
 part='certifications';
 if(s.professional&&r.certifications?.length){
  section('Certifications');
  for(const c of r.certifications)add('body',typeof c==='string'?c:join([c.name,c.issuer,c.date]));
 }
 part='experience';
 if(r.experience?.length){
  section(s.professional||s.compact?'Experience':'Work Experience');
  for(const [index,e] of r.experience.entries()){
   entry=index;
   if(s.professional){add('role',e.role||e.company,dates(e));add('sub',e.role&&e.company,e.location)}
   else if(s.compact)add('role',join([e.role,e.company,e.location,dates(e)]));
   else if(s.columns){add('role',e.company||e.role,'',dates(e));add('sub',join([e.company&&e.role,e.location]))}
   else if(s.modern)add('role',join([e.role,e.company,e.location]),dates(e));
   else {add('role',e.company||e.role,e.location);add('sub',e.company&&e.role,dates(e))}
   for(const b of String(e.description||'').split(/\n|[•▪]/))if(s.professional&&/^\s*Environment:/i.test(b))add('skill',b.trim());else if(b.trim())add('bullet','• '+b.replace(/^\s*[-▪*]\s*/,'').trim());
  }
 }
 entry=-1;part='education';
 if(r.education?.length){
  section('Education');
  for(const e of r.education){
   add('role',join([e.degree,e.field,e.school,e.location]),s.columns?'':dates(e),s.columns?dates(e):'');add('body',e.description);
  }
 }
 for(const k of ['projects','certifications','achievements','languages','publications']){
  part=k;
  if(!r[k]?.length||s.professional&&k==='certifications')continue;
  section(k[0].toUpperCase()+k.slice(1));
  if(k==='languages'){add('body',r[k].join(', '));continue}
  for(const e of r[k]){
   if(typeof e==='string')add('body',e);
   else {add(k==='projects'?'role':'body',join([e.name,e.title,e.issuer,e.date,e.link]));add('body',e.description)}
  }
 }
 return rows;
}
function make(r,options={}){
 const template=options.template==='Professional'?'Professional':Object.hasOwn(presets,options.template)?options.template:'Classic';
 const style={accent:'171717',...(template==='Professional'?{professional:true,font:'Arial',size:12,spacing:1.22,center:true,rule:true,inset:12}:presets[template])};
 const W=style.professional?612:595.28,H=style.professional?792:841.89;
 if(options.family==='Serif')style.font='Times New Roman';
 if(options.family==='Sans')style.font='Arial';
 if(Object.hasOwn(files,options.font))style.font=options.font;
 style.files=files[style.font];
 const doc=new PDF({autoFirstPage:false,margin:0,size:[W,H],info:{Title:r.title||'Resume'}});
 style.files.forEach((f,i)=>doc.registerFont(i?'Bold':'Regular',path.join(__dirname,'../public/type',f)));
 const rows=content(r,style);
 if(rows.length>1500||JSON.stringify(rows).length>180000)throw Error('Document too long to lay out.');
 const margin=style.professional?18:style.compact?30:style.academic?43:36,width=W-margin*2;
 const requestedSpacing=Math.max(1.08,Math.min(1.6,Number(options.spacing)||style.spacing));
 const preferred=Math.round(2*Math.max(8.5,Math.min(13,Number(options.size)||style.size)))/2;
 let pages,size,spacing;
 const font=(pt,bold)=>doc.font(bold?'Bold':'Regular').fontSize(pt);
 function wrap(text,max,pt,bold){
  font(pt,bold);
  const lines=[];let line='';
  for(let word of text.split(' ')){
   if(line&&doc.widthOfString(line+' '+word)>max){lines.push(line);line=''}
   if(word.length>3000)throw Error('Invalid word length');
   while(doc.widthOfString(word)>max){
    let n=1;const chars=Array.from(word);
    while(n<chars.length&&doc.widthOfString(chars.slice(0,n+1).join(''))<=max)n++;
    lines.push(chars.slice(0,n).join(''));word=chars.slice(n).join('');
   }
   line+=(line?' ':'')+word;
  }
  if(line)lines.push(line);
  return lines;
 }
 const candidates=[];
 for(let point=preferred;point>=8.49;point-=.5){
  candidates.push([point,requestedSpacing]);
  if(requestedSpacing>1.15)candidates.push([point,1.15]);
 }
 if(options.fixed===true)candidates.length=1;
 for([size,spacing] of candidates){
  const blocks=[];
  for(const [rowIndex,{text,type,right,date,cells}] of rows.entries()){
   const heading=type==='section',header=['name','contact'].includes(type);
   const bold=heading||type==='role'||type==='sub'||type==='name';
   const pt=style.professional?(type==='name'?14:type==='contact'?10:12):type==='name'?size*1.9:heading?size+1:type==='contact'?size-.5:size;
   const center=!!((style.center&&header)||(heading&&(style.academic||style.columns)));
   const color=bold?'101522':'20242C';
   const before=type==='bullet'?0.5:heading?size*(style.academic?1.25:.8):type==='role'?size*.52:style.compact?1:2;
   const height=pt*spacing;
   const fill=style.columns&&(header||heading)?(header?'DFDFDF':'ECECEC'):null;
   const x=style.columns&&header?10:style.columns&&['role','sub','bullet'].includes(type)?126:
     ['role','sub','bullet'].includes(type)?style.inset||0:0;
   const hang=type==='bullet'?10:0;
   const lines=[];
   function column(values,offset,strong,align='left'){
    values.forEach((v,i)=>{
     const w=font(pt,strong).widthOfString(v);
     (lines[i]??=[]).push({text:v,x:align==='right'?width-w:align==='center'?(width-w)/2:offset+(i?hang:0),bold:strong,w,align});
    });
   }
   if(type==='skill'){
    const split=text.indexOf(':')+1;
    const label=text.slice(0,split),items=text.slice(split).trim();
    column(wrap(label,width-6,pt,true),0,true);
    const last=lines.at(-1),left=last[0].w+pt*.55;
    const words=items.split(' ');
    let first='';
    font(pt,false);
    while(words.length&&doc.widthOfString(first+' '+words[0])<width-left-6){
     first+=(first?' ':'')+words.shift();
    }
    if(first)last.push({text:first,x:left,w:doc.widthOfString(first),bold:false,align:'inline'});
    if(words.length)for(const v of wrap(words.join(' '),width-6,pt,false))
     lines.push([{text:v,x:0,w:font(pt,false).widthOfString(v),bold:false,align:'left'}]);
   }else if(cells){
    cells.forEach(([name,items],i)=>{
     const max=width/3-11;
     const labels=wrap(name,max,pt,true);
     column(labels,i*width/3,true);
     const vals=wrap(items,max,pt,false);
     vals.forEach((v,k)=>(lines[k+labels.length]??=[]).push({text:v,x:i*width/3,bold:false,w:font(pt,false).widthOfString(v),align:'left'}));
    });
   }else{
    if(date)column(wrap(date,116,pt,false),0,false);
    const rw=right?font(pt,false).widthOfString(right)+13:0;
    const separate=rw>width*.43;
    column(wrap(text,width-x-hang-6-(separate?0:rw),pt,bold),x,bold,center?'center':'left');
    if(right){
     if(!separate)column([right],0,false,'right');
     else for(const v of wrap(right,width-8,pt,false)){const w=font(pt,false).widthOfString(v);lines.push([{text:v,x:width-w,w,bold:false,align:'right'}])}
    }
   }
   for(let k=0;k<lines.length;k+=12){
    const runs=lines.slice(k,k+12);
    blocks.push({entry:rows[rowIndex].entry,source:rows[rowIndex].text,part:rows[rowIndex].part,type,paragraph:type!=='skill'&&lines.length<=12&&!date&&!right&&!cells&&lines.length>1?text:null,runs,pt,height,before,color,center,fill,rule:!!((heading&&style.rule)||(style.compact&&header&&!['contact'].includes(rows[rowIndex+1]?.type))),h:before+height*runs.length+(heading?5:type==='bullet'?0:1)});
   }
  }
  const limit=H-84, total=blocks.reduce((n,b)=>n+b.h,0);
  // A document whose content fits on one page renders as one page. The old
  // check only did this when there were fewer than four blocks or a single
  // page was requested, so any fitting resume with four or more blocks was
  // force-split into a balanced two-page layout — page one holding the name
  // and skills while the work history sat alone on a near-empty page two.
  if(style.professional){
   pages=[[]];let y=0;
   blocks.forEach((b,i)=>{
    let need=b.h;
    for(let j=i;j+1<blocks.length&&['section','role','sub'].includes(blocks[j].type)&&j<i+3;j++)need+=blocks[j+1].h;
    if(y&&y+need>H-43){pages.push([]);y=0}
    pages.at(-1).push(b);y+=b.h;
   });
   break;
  }
  if(total<=limit){pages=[blocks];break}
  let best=-1,cost=Infinity,used=0;
  for(let i=1;i<blocks.length;i++){
   used+=blocks[i-1].h;
   if(used>limit||total-used>limit||['name','contact','section'].includes(blocks[i-1].type)||blocks[i].type==='sub'||(['role','sub'].includes(blocks[i-1].type)&&blocks[i].type==='bullet'))continue;
   // Pack page one while reserving enough space for a meaningful second page.
   const target=Math.min(limit,total*.65);
   const penalty=blocks[i].type==='section'?0:blocks[i].type==='role'?3:7;
   const c=Math.abs(target-used)+penalty;
   if(c<cost){best=i;cost=c}
  }
  if(best>0){pages=[blocks.slice(0,best),blocks.slice(best)];break}
  if(options.fixed===true||size===8.5&&spacing===candidates.at(-1)[1]){
   pages=[[]];let y=0;
   for(const b of blocks){if(y+b.h>limit){pages.push([]);y=0}pages.at(-1).push(b);y+=b.h}
   break;
  }
 }
 return {doc,layout:{template,style,pages,size,spacing,margin,width,W,H}};
}
async function pdf({doc,layout}){
 const {pages,margin,width,style,W}=layout;
 const chunks=[];
 const done=new Promise((resolve,reject)=>{doc.on('data',d=>chunks.push(d));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)))});
 pages.forEach((blocks,i)=>{
  doc.addPage();
  let y=style.professional?16:34;
  for(const b of blocks){
   if(b.fill)doc.rect(margin,y,width,b.h).fill('#'+b.fill);
   y+=b.before;
   if(b.rule)doc.moveTo(margin,y+b.height*b.runs.length+1).lineTo(W-margin,y+b.height*b.runs.length+1).lineWidth(.6).stroke('#'+style.accent);
   b.runs.forEach((line,j)=>line.forEach(run=>{
    doc.font(run.bold?'Bold':'Regular').fontSize(b.pt).fillColor('#'+(run.bold?'101522':b.color))
       .text(run.text,margin+run.x,y+j*b.height,{lineBreak:false});
   }));
   y+=b.h-b.before;
  }
 });
 doc.end();return done;
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function docx({layout}){
 const {pages,style,margin,width}=layout,zip=new Zip(),body=[];
 const font=style.font==='Times New Roman'?'Liberation Serif':style.font==='Arial'?'Liberation Sans':style.font;
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const tags=[],links=[];
 style.files.forEach((file,i)=>{
  const key=require('node:crypto').randomUUID().toUpperCase();
  const bytes=require('node:fs').readFileSync(path.join(__dirname,'../public/type',file));
  const mask=Buffer.from(key.replaceAll('-',''),'hex').reverse();
  for(let k=0;k<32;k++)bytes[k]^=mask[k%16];
  zip.file('word/fonts/font'+i+'.odttf',bytes);
  tags.push('<w:embed'+(i?'Bold':'Regular')+' r:id="rId'+(i+1)+'" w:fontKey="{'+key+'}"/>');
  links.push('<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/font" Target="fonts/font'+i+'.odttf"/>');
 });
 zip.file('word/fontTable.xml','<w:fonts xmlns:w="'+ns+'" xmlns:r="'+rel+'"><w:font w:name="'+font+'">'+tags.join('')+'</w:font></w:fonts>');
 zip.file('word/_rels/document.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/fontTable" Target="fontTable.xml"/></Relationships>');
 zip.file('word/_rels/fontTable.xml.rels','<Relationships xmlns="'+pkg+'">'+links.join('')+'</Relationships>');
 pages.forEach((blocks,i)=>blocks.forEach((b,j)=>{
  const paragraphs=b.paragraph?[[{...b.runs[0][0],text:b.paragraph}]]:b.runs;
  paragraphs.forEach((line,k)=>{
   line.sort((a,b)=>a.x-b.x);
   const last=k===paragraphs.length-1;
   const tabs=line.slice(1).filter(r=>r.align!=='inline').map(r=>'<w:tab w:val="'+r.align+'" w:pos="'+Math.round((r.align==='right'?width:r.x)*20)+'"/>').join('');
   const props=[
    i&&j===0&&k===0?'<w:pageBreakBefore/>':'',
    b.rule&&last?'<w:pBdr><w:bottom w:val="single" w:sz="5" w:space="1" w:color="'+style.accent+'"/></w:pBdr>':'',
    b.fill?'<w:shd w:fill="'+b.fill+'"/>':'',
    tabs?'<w:tabs>'+tabs+'</w:tabs>':'',
    '<w:spacing w:before="'+(k?0:Math.round(20*b.before))+'" w:after="'+(last?(b.type==='section'?95:b.type==='bullet'?0:18):0)+'" w:line="'+Math.round(b.height*20)+'" w:lineRule="exact"/>',
    b.paragraph&&b.type==='bullet'?'<w:ind w:left="'+Math.round((line[0].x+10)*20)+'" w:hanging="200"/>':line[0].align==='left'?'<w:ind w:left="'+Math.round(line[0].x*20)+'"/>':'<w:jc w:val="'+line[0].align+'"/>'
   ].join('');
   const face=style.professional?(b.type==='section'?'Georgia':'Calibri'):font;
   const runs=line.map((r,n)=>'<w:r><w:rPr><w:rFonts w:ascii="'+face+'" w:hAnsi="'+face+'"/>'+(r.bold?'<w:b/>':'')+'<w:color w:val="'+(r.bold?'101522':b.color)+'"/><w:sz w:val="'+Math.round(b.pt*2)+'"/></w:rPr>'+(n&&r.align!=='inline'?'<w:tab/>':'')+'<w:t xml:space="preserve">'+escape((r.align==='inline'?' ':'')+r.text)+'</w:t></w:r>').join('');
   body.push('<w:p><w:pPr>'+props+'</w:pPr>'+runs+'</w:p>');
  });
 }));
 zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body.join('')+'<w:sectPr><w:pgSz w:w="'+Math.round(layout.W*20)+'" w:h="'+Math.round(layout.H*20)+'"/><w:pgMar w:top="'+(style.professional?320:680)+'" w:left="'+margin*20+'" w:right="'+margin*20+'" w:bottom="'+(style.professional?280:680)+'"/></w:sectPr></w:body></w:document>');
 return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
module.exports={make,pdf,docx};
