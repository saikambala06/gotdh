const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../public/js/atsScore');
const job={description:'Required skills: SQL\nPreferred skills: Python'};
test('prioritize required skills and distinguish claims from work evidence',()=>{
 const sql=M.assess({skills:['SQL']},job),py=M.assess({skills:['Python']},job);
 assert.ok(sql.total>py.total);
 assert.ok(py.missing.includes('SQL'));
 assert.ok(M.assess({skills:['SQL'],experience:[{description:'Built SQL reports'}]},job).total>sql.total);
 assert.equal(M.assess({experience:[{role:'Engineer'}]},{description:'Join our team',title:'Engineer'}).total,null);
});
test('aliases count once and unspecified requirements stay unscored',()=>{
 const a=M.assess({skills:['JS']},{description:'Required skills: JavaScript'});
 assert.deepEqual(a.matched,['JavaScript']);
 assert.equal(a.rows.filter(x=>x.value==null).length,4);
});
test('contact and results checks respond to actual evidence',()=>{
 const a=M.assess({personal:{name:'Test'},experience:[{description:'Cut costs 12%'}]},job);
 assert.equal(a.rows.find(x=>x.label==='Contact information').value,1/3);
 assert.equal(a.rows.find(x=>x.label==='Measurable results').value,1/3);
});
