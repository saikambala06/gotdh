const test=require('node:test'),assert=require('node:assert/strict');
const {analyze}=require('../public/js/atsScore');
test('each posting skill comes from a requirement, ignoring background and perks',()=>{
 const report=analyze(['About us','We run AWS and Oracle.','Requirements','Strong experience with SQL Server and T-SQL.','Proficiency in Python','Benefits','Health and welfare benefits: medical and dental insurance, 401(k) and profit sharing.','Base salary is one component of total rewards.','Related jobs','Terraform'].join('\n'));
 assert.deepEqual(report.skillsFound,['SQL Server','T-SQL','Python']);
 assert.equal(report.jobSources.Python,'Proficiency in Python');
 assert.deepEqual(report.highlights,['Health and welfare benefits','medical and dental insurance','401(k) and profit sharing.']);
});
test('never manufacture a compound skill from unrelated lines',()=>{
 assert.deepEqual(analyze('Skills:\nSpark\nSQL').skillsFound,['Spark','SQL']);
 assert.deepEqual(analyze('About us\nWe sell Oracle licenses.\nBenefits\nDental insurance').skillsFound,[]);
});
