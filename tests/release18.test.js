const test=require('node:test'),assert=require('node:assert/strict');
const {parseResumeText}=require('../utils/resumeParser');
const extract=require('../utils/extract');
const {analyze}=require('../public/js/atsScore');
const head=['Alex Test','Technical Skills','Testing Tools: Selenium WebDriver, Playwright, JMeter','Languages: Java, SQL, Python (Advanced)','Tools: Jenkins, Git, Jenkins','Work Experience'];
const jobs=['UPS New Jersey','QA Automation Engineer Feb 2024 - Nov 2025','• Built end-to-end tests using Selenium.','AutoNation Fort Lauderdale, FL','Manual and Automation Test Engineer Oct 2022 - Jan 2024','• Reviewed project reports.'];
function check(data){
 assert.deepEqual(data.experience.slice(0,2).map(r=>[r.company,r.location]),[['UPS','New Jersey'],['AutoNation','Fort Lauderdale, FL']]);
 assert.deepEqual(data.skills,['Selenium WebDriver','Playwright','JMeter','Java','SQL','Python','Jenkins','Git']);
 assert.deepEqual(data.skillGroups.map(g=>g.name),['Testing Tools','Languages','Tools']);
}
test('12-page PDF preserves employers, skills, locations and last role',async()=>{
 const doc=new (require('pdfkit'))(),parts=[];
 const buffer=new Promise(resolve=>doc.on('data',b=>parts.push(b)).on('end',()=>resolve(Buffer.concat(parts))));
 doc.fontSize(10).text(head.concat(jobs).join('\n'));
 for(let i=0;i<11;i++)doc.addPage().text('Other Employer '+i+' | Austin, TX\nTest Engineer Jan 2010 - Jan 2011\n• Tested releases.');
 doc.end();const r=parseResumeText(await extract({originalname:'test.pdf',buffer:await buffer}));
 check(r);assert.equal(r.experience.length,13);assert.equal(r.experience.at(-1).company,'Other Employer 10');
});
test('long DOCX retains the last bullet past 100k characters',async()=>{
 const zip=new(require('jszip'))();
 const rows=head.concat(jobs,Array(2100).fill('• Verified transaction records across distribution centers.'),'• Validated final release.');
 zip.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+rows.map(x=>'<w:p><w:r><w:t>'+x+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>');
 const r=parseResumeText(await extract({originalname:'test.docx',buffer:await zip.generateAsync({type:'nodebuffer'})}));
 check(r);assert.match(r.experience.at(-1).description,/Validated final release/);
});
test('skill labels, wrapped terms and QA categorization',()=>{
 const r=parseResumeText('Alex Test\nSkills\nSelenium, JMeter, Cypress\nCloud: Microsoft\nFabric, Azure\nTest Management Tools\nJira, Zephyr');
 assert.deepEqual(r.skillGroups.map(g=>g.name),['Testing & Quality Assurance','Cloud','Test Management Tools']);
 assert.deepEqual(r.skillGroups[1].items,['Microsoft Fabric','Azure']);
});
test('posting excludes form questions, nonrequirements and employer stack',()=>{
 const r=analyze('About Us\nWe use Azure.\nRequirements\nExperience with Selenium and JMeter\nPython is not required\nBenefits\nDental insurance\nApply for this job\nDo you have Oracle experience?');
 assert.deepEqual(r.skillsFound,['Selenium','JMeter']);
 assert.deepEqual(r.highlights,['Dental insurance']);
 assert.deepEqual(r.qualificationPhrases,['Experience with Selenium and JMeter']);
});
test('comma-separated employer acronym, state and separate location row',()=>{
 for(const h of ['QA Automation Engineer, UPS, New Jersey','QA Automation Engineer at UPS, New Jersey','UPS\nNew Jersey\nQA Automation Engineer']){
 const [e]=parseResumeText('Alex Test\nWork Experience\n'+h+' Feb 2024 - Nov 2025\n• Built tests.').experience;
 assert.deepEqual([e.role,e.company,e.location],['QA Automation Engineer','UPS','New Jersey']);
 }
});
test('Groq alone serves the shared JSON client',async t=>{
 const old=process.env.GROQ_API_KEY;process.env.GROQ_API_KEY='temporary';
 t.after(()=>{if(old===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=old});
 t.mock.method(global,'fetch',async(url,options)=>{
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
 assert.equal(options.headers.Authorization,'Bearer temporary');
 return Response.json({choices:[{message:{content:'{"letter":"Example"}'}}]});
 });
 assert.equal((await require('../utils/providers').ask('groq','Return a letter',{})).letter,'Example');
});
