const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {compare,detect,analyze}=require('../public/js/atsScore');
const {parseResumeText}=require('../utils/resumeParser');
const posting=[
 'Qualifications:',
 '7+ years of data engineering experience including 4+ years of hands-on PySpark development.',
 'Production experience with Microsoft Fabric and Databricks.',
 'Python, Spark SQL, SQL, Delta Lake, Azure, CI/CD and Power BI.',
 'Preferred skills: AWS, Terraform, Bicep, Azure DevOps, GitHub Actions.',
 'Equal Employment Opportunity employer.',
 'Visa sponsorship is not available.'
].join('\n');
const resume={summary:'Data engineer using PowerBI.',skills:['Python','PySpark','Azure','SQL','Databricks'],
 experience:[{role:'Engineer',company:'Example',description:'Documented internal processes.\nResponsible for building Spark SQL pipelines on Delta Lake, reducing latency by 25%.'}],
 projects:[{name:'Microsoft Fabric',description:'Deployed using CI-CD.'}]};
test('Screenshot reconstruction: 10 of 15 from evidence across sections',()=>{
 const report=compare(resume,posting);
 assert.equal(report.matched.length,10);
 assert.equal(report.skillsFound.length,15);
 assert.equal(report.score,67);
 assert.deepEqual(report.missing,['AWS','Terraform','Bicep','Azure DevOps','GitHub Actions']);
 assert.equal(report.evidence['Spark SQL'].label,'Example');
 assert.equal(report.evidence['CI/CD'].label,'Projects');
 assert.ok(report.qualificationPhrases.some(q=>q.includes('4+ years')));
 assert.ok(report.qualificationPhrases.some(q=>q.startsWith('Preferred')));
 assert.deepEqual(report.highlights,['Equal Employment Opportunity employer.','Visa sponsorship is not available.']);
});
test('No partial matches or duplicate aliases',()=>{
 assert.deepEqual(detect('JS, JavaScript, K8s, Kubernetes, C++, C#, Spark SQL, GitHub Actions, Azure DevOps, MySQL, Django'),['JavaScript','Kubernetes','C++','C#','Spark SQL','GitHub Actions','Azure DevOps','MySQL','Django']);
 assert.equal(compare({skills:['JavaScript','MySQL']},'Java, SQL').score,0);
 assert.equal(compare({},'').score,0);
 assert.deepEqual(detect('No experience with AWS'),[]);
});
test('Qualifications and highlights preserve wording in other industries',()=>{
 const ad='Minimum qualifications:\nActive nursing license\nBLS required\nBenefits:\nHybrid schedule\nDental insurance';
 const info=analyze(ad);
 assert.deepEqual(info.highlights,['Hybrid schedule','Dental insurance']);
 assert.ok(info.qualificationPhrases.includes('Active nursing license'));
});
test('Browser and server share the same keyword engine',()=>{
 assert.equal(fs.readFileSync('public/js/atsScore.js','utf8'),fs.readFileSync('browser-extension/content/skills-data.js','utf8'));
});
test('Several roles without blank lines retain distinct bullet lists',()=>{
 const r=parseResumeText('Example User\nExperience\nData Engineer | A\nFeb 2024 - Present\nBuilt Python models\nCreated reports\nAnalyst | B\n2020 - 2023\nBuilt dashboards\nIntern | C\n2019 - 2020\nTested SQL');
 assert.equal(r.experience.length,3);
 assert.deepEqual(r.experience.map(e=>e.company),['A','B','C']);
 assert.equal(r.experience[0].description,'Built Python models\nCreated reports');
});
