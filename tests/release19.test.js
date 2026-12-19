const test=require('node:test'),assert=require('node:assert/strict');
const {parseResumeText:parse}=require('../utils/resumeParser');
const {analyzeJobWithAI}=require('../utils/aiResumeParser');
test('education records use actual degree, location and dates, never GPA as degree',()=>{
 const r=parse('Test Person\nEducation\nUniversity of Florida | Gainesville, FL | 2018 - 2022\nBachelor of Science in Computer Science\nGPA 3.7\nMaster of Science in Analytics, New York University May 2024\nExample College\nGPA 3.4');
 assert.deepEqual(r.education.map(e=>[e.school,e.degree,e.field,e.location,e.endDate]),[['University of Florida','Bachelor of Science','Computer Science','Gainesville, FL','2022'],['New York University','Master of Science','Analytics','','May 2024'],['Example College','','','','']]);
});
test('experience and courses do not become self-declared skills',()=>{
 const r=parse('Alex Test\nSummary\nBuilt software using Java and Python.\nWork Experience\nClient: UPS\nLocation: New Jersey\nPosition: QA Automation Engineer\nDuration: Feb 2024 - Nov 2025\n• Performed API testing.\nEducation\nExample College\nCoursework: Databases');
 assert.deepEqual(r.skills,[]);
 assert.equal(r.experience[0].company,'UPS');assert.equal(r.experience[0].location,'New Jersey');
 assert.equal(r.experience[0].role,'QA Automation Engineer');
 assert.deepEqual(parse('Test User\nSkills\nTools: Jira, Selenium\nCurrently learning AWS\nReferences\nJava, Oracle').skills,['Jira','Selenium']);
});
test('Groq only selects sourced job facts and rejects other roles, substrings and invented benefits',async t=>{
 const old=process.env.GROQ_API_KEY;process.env.GROQ_API_KEY='mock';
 t.after(()=>{if(old===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=old});
 let host;
 t.mock.method(global,'fetch',async url=>{
 host=new URL(url).hostname;
 return Response.json({choices:[{message:{content:JSON.stringify({skills:['Java','JavaScript','MySQL','SQL','AWS'],highlights:['Dental insurance','Free lunch'],qualifications:['Experience with JavaScript and MySQL.','Requires 10 years.']})}}]});
 });
 const a=await analyzeJobWithAI('Engineer','Example','Qualifications\nExperience with JavaScript and MySQL.\nBenefits\nDental insurance\nRelated jobs\nAWS');
 assert.equal(host,'api.groq.com');assert.deepEqual(a.skills,['JavaScript','MySQL']);
 assert.deepEqual(a.highlights,['Dental insurance']);assert.deepEqual(a.qualifications,['Experience with JavaScript and MySQL.']);
});
test('standalone matching page is absent in deployed routes and navigation',()=>{
 const fs=require('node:fs');
 assert.equal(fs.existsSync('public/match.html'),false);
 for(const f of ['public/js/library.js','public/js/sidebar.js','vercel.json'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/match\.html|\|match\||job match/i);
});
