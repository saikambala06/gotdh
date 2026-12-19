// Draw the same measured text runs as the PDF. SVG stays selectable at any zoom.
(function(){
 const faces=new Map();
 function element(parent,tag,attrs){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  parent.append(node);return node;
 }
 window.renderPaper=async(plan,container,highlight)=>{
  const {W,H,width,margin,pages,style}=plan;
  const key=style.files.join('');
  container.replaceChildren();
  const sheets=pages.map((_,i)=>element(container,'svg',{viewBox:'0 0 '+W+' '+H,'aria-label':'Page '+(i+1),'text-rendering':'geometricPrecision'}));
  if(!faces.has(key)){
   const name='Paper'+faces.size;
   const ready=Promise.all(style.files.map(async(file,i)=>{
    const face=new FontFace(name,'url("/type/'+file+'")',{weight:i?'700':'400'});
    await face.load();document.fonts.add(face);
   })).then(()=>name).catch(()=>'serif');
   faces.set(key,ready);
  }
  const name=await faces.get(key);
  pages.forEach((blocks,i)=>{
   const sheet=sheets[i];sheet.setAttribute('font-family',name);
   let y=34;
   for(const b of blocks){
    if(b.fill)element(sheet,'rect',{x:margin,y,width,height:b.h,fill:'#'+b.fill});
    y+=b.before;
    if(b.rule)element(sheet,'rect',{x:margin,y:y+b.height*b.runs.length+1,width,height:.6,fill:'#'+style.accent});
    const mark=highlight?.(b);
    const skillText=b.type==='skill'?b.runs.flat().filter(r=>!r.bold).map(r=>r.text).join(' '):'';
    const ranges=[];
    if(Array.isArray(mark))for(const k of mark){
     let start=skillText.indexOf(k);
     while(start>=0){
      const end=start+k.length;
      if((!start||skillText.slice(start-2,start)===', ')&&(end===skillText.length||skillText.slice(end,end+2)===', '))ranges.push([start,end]);
      start=skillText.indexOf(k,start+1);
     }
    }
    let offset=0;
    b.runs.forEach((line,j)=>line.forEach(run=>{
     function shade(left,w){
      if(w>0)element(sheet,'rect',{x:margin+run.x+left-1,y:y+j*b.height,width:w+2,height:b.height,rx:1,fill:'#fff0aa','data-highlight':'#fff0aa'});
     }
     if(mark===true)shade(0,run.w);
     if(Array.isArray(mark)&&!run.bold){
      const end=offset+run.text.length;
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.font=b.pt+'px '+name;
      for(const [a,z] of ranges){
       const lo=Math.max(offset,a),hi=Math.min(end,z);
       if(hi>lo)shade(ctx.measureText(run.text.slice(0,lo-offset)).width,ctx.measureText(run.text.slice(lo-offset,hi-offset)).width);
      }
      offset=end+1;
     }
     const t=element(sheet,'text',{x:margin+run.x,y:y+j*b.height+b.pt*.93,'font-weight':run.bold?700:400,'font-size':b.pt,fill:run.bold?'#101522':'#'+b.color});
     t.textContent=run.text;t.dataset.part=b.part||"personal";t.dataset.entry=b.entry??-1;t.dataset.source=b.source||"";
    }));
    y+=b.h-b.before;
   }
  });
 };
})();
