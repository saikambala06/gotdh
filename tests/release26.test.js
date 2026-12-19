const test=require('node:test'),assert=require('node:assert/strict');
const {make,pdf,docx}=require('../utils/document');
const Zip=require('jszip');
const designs=require('../public/js/designs');
const resume={personal:{name:'Alex Morgan'},summary:'Analytics engineer working on reporting infrastructure.',skills:['Python','SQL','Azure','Tableau'],experience:Array.from({length:3},(_,i)=>({role:'Engineer',company:'Company '+i,description:Array.from({length:12},(_,j)=>'Delivered milestone '+(i*12+j+1)+' with production reporting checks and SQL validation for the financial operations team.').join('\n')}))};
for(const template of Object.keys(designs))test(template+' keeps 36 bullets on the pages it needs',async()=>{
 const plan=make(resume,{template});
 const {pages}=plan.layout;
 // A template whose content fits on one page must not manufacture a
 // second page. One that genuinely needs two must balance them; the PDF
 // page count and the DOCX page-break count must both match the layout.
 assert.ok(pages.length===1||pages.length===2,template);
 const blocks=pages.flat();
 assert.equal(blocks.filter(b=>b.type==='bullet').length,36);
 assert.ok(blocks.filter(b=>b.type==='bullet').every(b=>b.before<=1));
 if(pages.length===2)assert.ok(pages[0].reduce((n,b)=>n+b.h,0)>pages[1].reduce((n,b)=>n+b.h,0)-35);
 const runs=blocks.flatMap(b=>b.runs.flat());
 assert.ok(runs.some(r=>r.bold&&r.text.includes('Programming')));
 assert.ok(runs.some(r=>!r.bold&&r.text.includes('Python')));
 const file=await (await import('unpdf')).getDocumentProxy(new Uint8Array(await pdf(plan)));
 assert.equal(file.numPages,pages.length);
 let text='';
 for(let i=1;i<=pages.length;i++)text+=(await (await file.getPage(i)).getTextContent()).items.map(x=>x.str).join(' ');
 await file.loadingTask.destroy();
 const z=await Zip.loadAsync(await docx(plan));
 const xml=await z.file('word/document.xml').async('string');
 assert.equal(xml.split('w:pageBreakBefore').length,pages.length);
 for(let n=1;n<=36;n++)for(const body of [text,xml])assert.ok(body.includes('milestone '+n+' with'),n+' missing');
});
