const test=require('node:test');
const assert=require('node:assert/strict');
const {generatePdfBuffer}=require('../utils/simplePdf');
const extract=require('../utils/extract');
const {parseResumeText}=require('../utils/resumeParser');
const local=require('../utils/localMatch');
const jwt=require('jsonwebtoken');
const express=require('express');
const sample={personal:{name:'Rita Shah',email:'rita@example.com'},summary:'Data engineer',skills:['Java','SQL','Python'],experience:[{role:'Engineer',company:'Example',description:'Built 20 pipelines'}]};
const pdf=generatePdfBuffer(sample);
test('Node PDF import with no browser DOMMatrix',async()=>{
  delete globalThis.DOMMatrix;
  const data=parseResumeText(await extract({originalname:'resume.pdf',buffer:pdf}));
  assert.equal(data.personal.email,sample.personal.email);
  assert.ok(data.skills.includes('SQL'));
});
test('DOCX round trip with escaped characters',async()=>{
  globalThis.JSZip=require('../public/js/jszip.min.js');
  require('../public/js/word');
  const buffer=Buffer.from(await buildResumeDocx({...sample,summary:'R&D <data>'}));
  const text=await extract({originalname:'resume.docx',buffer});
  assert.match(text,/R&D <data>/);
  assert.match(text,/Built 20 pipelines/);
});
test('Reject renamed and incorrect formats',async()=>{
  for(const name of ['bad.pdf','bad.doc','bad.docx'])await assert.rejects(extract({originalname:name,buffer:Buffer.from('bad data')}),/Cannot read/);
});
test('Inline skills are separate from contact fields',()=>{
  const r=parseResumeText('Rita Shah\nSkills: Python, SQL, Git\nExperience:\n2020 - 2025');
  assert.equal(r.personal.location,'');assert.equal(r.personal.phone,'');assert.ok(r.skills.includes('SQL'));
});
test('Offline cover letter uses only documented facts and distinguishes JavaScript from Java',()=>{
  const {focus,evidence}=local.highlights(sample,'Engineer','JavaScript, SQL');
  assert.deepEqual(focus,['SQL']);
  assert.deepEqual(evidence,[]);
  assert.match(local.letter(sample,'Engineer','Acme','Experience with SQL required.'),/My relevant skills include SQL\./);
});
test('Authenticated multipart routes and local fallback',async t=>{
  process.env.JWT_SECRET=require('node:crypto').randomUUID();
  const app=express();app.use(express.json());app.use('/api/resumes',require('../routes/resumes'));
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/api/resumes/parse';
  const headers={Authorization:'Bearer '+jwt.sign({id:'test'},process.env.JWT_SECRET)};
  const send=(data,name='sample.pdf')=>{
    const body=new FormData();body.append('file',new Blob([data]),name);
    return fetch(url,{method:'POST',headers,body});
  };
  await t.test('anonymous access denied',async()=>assert.equal((await fetch(url,{method:'POST'})).status,401));
  await t.test('valid PDF returns parsed fields',async()=>{
    const r=await send(pdf);assert.equal(r.status,200);assert.equal((await r.json()).parsed.personal.email,sample.personal.email);
  });
  await t.test('corrupt PDF gives JSON',async()=>{const r=await send('invalid');assert.equal(r.status,422);assert.ok((await r.json()).error)});
  await t.test('wrong extension',async()=>assert.equal((await send('abc','text.exe')).status,400));
  await t.test('size limit',async()=>assert.equal((await send(Buffer.alloc(4*1024*1024+1))).status,413));
  await t.test('paste route',async()=>{
    const r=await fetch(url+'-text',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({text:'Rita Shah\nrita@example.com'})});
    assert.equal((await r.json()).parsed.personal.name,'Rita Shah');
  });
});
