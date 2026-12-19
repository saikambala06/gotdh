(function(root){
  const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const join=values=>values.filter(Boolean).join('  |  ');
  async function build(r){
    const zip=new root.JSZip(), p=r.personal||{}, body=[];
    function line(value,size=21,bold=false){
      for(const t of String(value||'').split(/\r?\n/)){
        if(!t.trim())continue;
        body.push(`<w:p><w:pPr>${bold?'<w:keepNext/>':''}<w:spacing w:before="${bold?160:0}" w:after="65"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>${bold?'<w:b/>':''}<w:color w:val="${size>22?'243D68':'232E3E'}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r></w:p>`);
      }
    }
    const heading=t=>line(t.toUpperCase(),24,true);
    line(p.name,38,true);
    line(join([p.email,p.phone,p.location]),20);
    line(join([p.linkedin,p.portfolio]),20);
    if(r.summary){heading('Summary');line(r.summary)}
    if(r.skills?.length){heading('Skills');if(r.skillGroups?.length){for(const g of r.skillGroups)if(g.items.length)line(g.name+': '+g.items.join(', '))}else line(r.skills.join(', '))}
    for(const key of ['experience','education','projects','certifications','achievements','languages','publications']){
      if(!r[key]?.length)continue;
      heading(key);
      for(const item of r[key]){
        if(typeof item==='string'){line(item);continue}
        const dates=[item.startDate,item.current?'Present':item.endDate].filter(Boolean).join(' – ');
        line(join([item.role,item.company,item.degree,item.field,item.school,item.name,item.title,item.issuer,item.location,item.date,dates]),22,true);
        line(item.link);
        line(item.description);
      }
    }
    zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="840" w:left="1000" w:right="1000" w:bottom="840"/></w:sectPr></w:body></w:document>');
    return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
  }
  root.buildResumeDocx=build;
  root.saveResumeDocx=async (resume,name)=>{
    try{
      const bytes=await build(resume);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
      a.download=(name||resume.personal?.name||'Resume').replace(/[^\p{L}\d.-]/gu,'_')+'.docx';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    }catch{alert('Word export failed. Please reload and retry.')}
  };
})(globalThis);
