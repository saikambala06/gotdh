const test=require('node:test');
const assert=require('node:assert/strict');
const {parseResumeText}=require('../utils/resumeParser');
const {analyze}=require('../public/js/atsScore');
const engine=require('../utils/document');
const extract=require('../utils/extract');
const Zip=require('jszip');
const raw=[
 'Test Candidate','Technical Skills','Languages: Python, SQL, Python','Cloud: Microsoft Fabric, Power','BI, CI/CD',
 'Work Experience','Microsoft Redmond, WA','Data Engineer Feb 2024 - Present',
 '• Built pipelines on Microsoft Fabric Lakehouse,','OneLake, ADLS Gen2, Power BI, and Azure DevOps.',
 '• Supported reporting across Azure Date','Grain, ACR/NonACR reporting and partner workflows.',
 'Marketing Manager | Acme | New York, NY','Jan 2020 – Jan 2024','• Managed 3 campaigns.',
 'Education','Example University'
].join('\n');
const r=parseResumeText(raw);
test('Wrapped bullets, role fields and categorized skills',()=>{
 const [a,b]=r.experience;
 assert.deepEqual([a.role,a.company,a.location,a.current],['Data Engineer','Microsoft','Redmond, WA',true]);
 assert.equal(a.description.split('\n').length,2);
 assert.match(a.description,/Lakehouse, OneLake/);assert.match(a.description,/Azure Date Grain/);
 assert.deepEqual([b.role,b.company,b.location],['Marketing Manager','Acme','New York, NY']);
 assert.deepEqual(r.skills,['Python','SQL','Microsoft Fabric','Power BI','CI/CD']);
});
test('Portal footer and role blurb stay outside qualifications',()=>{
 const a=analyze('Qualifications:\nThis hands-on role will focus on development.\n7+ years of data engineering experience\nStrong SQL experience\nTravel required\nTravel typically 5% or less a year\nEqual Employment Opportunity\nRedapt is an equal opportunity employer.\nApplicants will not be discriminated against.\nAll employment is decided based on qualifications.\n#LI-MW1');
 assert.deepEqual(a.qualificationPhrases,['7+ years of data engineering experience','Strong SQL experience']);
 assert.equal(a.highlights.filter(s=>s.includes('Opportunity')).length,1);
});
test('Six distinct DOCX styles, a fitting PDF stays on one page, text is selectable',async()=>{
 const styles=new Set();
 for(const template of ['Classic','Modern','Compact','Harvard','Mercury',"Jake's"]){
  const plan=engine.make(r,{template});
  const buffer=await engine.pdf(plan);
  const pdf=await (await import('unpdf')).getDocumentProxy(new Uint8Array(buffer));
  // The fixture fits on one page, so the export must be one page — not a
  // two-page layout with the work history alone on a near-empty page two.
  assert.equal(pdf.numPages,1);await pdf.loadingTask.destroy();
  const text=await extract({buffer,originalname:'resume.pdf'});
  assert.match(text,/Redmond, WA/);assert.match(text,/Managed 3 campaigns/);
  const doc=await engine.docx(plan);
  const xml=await (await Zip.loadAsync(doc)).file('word/document.xml').async('string');
  assert.equal(xml.split('w:pageBreakBefore').length,1);
  assert.match(await extract({buffer:doc,originalname:'resume.docx'}),/Managed 3 campaigns/);
  styles.add(xml);
 }
 assert.equal(styles.size,6);
});
test('PDF layout extraction handles wrapped work and multi-column date heading',async()=>{
 const PDF=require('pdfkit'),doc=new PDF(),chunks=[];
 const ready=new Promise(resolve=>doc.on('data',b=>chunks.push(b)).on('end',()=>resolve(Buffer.concat(chunks))));
 doc.fontSize(10).text('Test Candidate',40,60).text('Experience',40,90).text('Microsoft',40,120).text('Redmond, WA',410,120).text('Data Engineer',40,137).text('Feb 2024 - Present',410,137);
 doc.text('• Built pipelines on Microsoft Fabric Lakehouse,',40,156).text('OneLake, ADLS Gen2 and Power BI.',50,171).text('• Maintained reporting quality.',40,188);
 doc.end();
 const result=parseResumeText(await extract({originalname:'example.pdf',buffer:await ready}));
 const [e]=result.experience;
 assert.deepEqual([e.role,e.company,e.location],['Data Engineer','Microsoft','Redmond, WA']);
 assert.equal(e.description.split('\n').length,2);
 assert.match(e.description,/Lakehouse, OneLake/);
});
