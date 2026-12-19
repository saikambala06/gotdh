const fs=require('node:fs');
for(const file of ['studio.html','templates.html','js/templates.js','js/studio-api.js','js/designs.js','css/templates.css','js/paper.js','js/groups.js','css/studio.css','js/studio.js','js/atsScore.js','content/skills-data.js']){
 const target='browser-extension/'+file;
 fs.mkdirSync(require('node:path').dirname(target),{recursive:true});
 fs.copyFileSync('public/'+(file.startsWith('content/')?'js/atsScore.js':file),target);
}

fs.cpSync('public/type','browser-extension/type',{recursive:true});
