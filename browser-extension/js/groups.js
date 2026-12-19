(function(root){
 const rules=[
 ['Testing & Quality Assurance',/selenium|webdriver|testng|junit|cucumber|playwright|cypress|appium|postman|rest assured|jmeter|loadrunner|soapui|regression test|manual test|automation test|test automation|quality assurance|pytest|mocha|jest|test cases|test plans|test rail|testrail|zephyr|functional testing|api testing|bugzilla|qtp|uft\b/i],
 ['Development & Delivery',/jenkins|maven|gradle|bitbucket|bamboo|github actions|visual studio|intellij|eclipse/i],
 ['Project Management & Collaboration',/jira|confluence|kanban|scrum|agile|waterfall|trello|asana|project management/i],
 ['Operating Systems',/linux|windows|ubuntu|macos|android|^ios$|unix/i],
 ['Web Development',/html|css|node\.?js|^react|angular|vue|next\.js|spring boot|django/i],
 ['Data Governance & Security',/unity catalog|hive metastore|row.level|security|governance|access control|^views$|external tables|encryption|rbac|iam\b/i],
 ['Business Intelligence & Reporting',/power ?bi|dax\b|tableau|pivot|reporting|semantic model|analysis services|model validation|looker/i],
 ['Databases & File Formats',/sql server|redis|cassandra|dynamodb|azure sql|database|postgres|mysql|mongodb|oracle|parquet|csv|json|excel|delta tables|rest api|xml\b|nosql/i],
 ['Orchestration & MLOps',/devops|ci.?cd|yaml|git|terraform|pipelines|orchestrat|processhub|sangam|monitor|logging|mlops|airflow|data factory|retries|production support|docker|kubernetes/i],
 ['Data Modeling & Engineering',/modeling|architecture|etl|elt\b|schema|grain|business keys|data quality|migration|reconciliation|data engineering/i],
 ['Cloud & Data Platforms',/azure|aws|amazon web|fabric|lake|synapse|databricks|cloud|gcp|adls|snowflake|bigquery/i],
 ['Programming & Data Processing',/python|spark|sql\b|powershell|java|typescript|c\+\+|^c#|scala|pandas|numpy|bash|^go$|^r$|ruby|rust|kotlin|swift|php/i],
 ['Web Development',/react|angular|node\.?js|html|css|vue|next\.js/i]
 ];
 const key=s=>s.trim().toLowerCase();
 const flat=a=>a.flatMap(g=>g.items);
 function group(skills,prior=[]){
  const map=new Map(),seen=new Set();
  for(const s of skills){
   if(typeof s!=='string'||!s.trim()||seen.has(key(s)))continue;
   seen.add(key(s));
   const title=prior.find(g=>g.items?.some(x=>key(x)===key(s)))?.name?.trim()||rules.find(([,re])=>re.test(s))?.[0]||'Other skills';
   if(!map.has(title))map.set(title,[]);
   map.get(title).push(s.trim());
  }
  return Array.from(map,([name,items])=>({name,items}));
 }
 function fromLines(lines,skills,parse){
  let current;const prior=[];
  for(const line of lines){
   const h=line.match(/^\s*[•▪*-]?\s*([^:\n]{1,52}):\s*(.*)$/);
   if(h){current={name:h[1].trim(),items:[]};prior.push(current)}
   if(current)current.items.push(...parse([h?h[2]:line]));
  }
  return group(skills,prior);
 }
 function mount(el,groups,onchange){
  function element(parent,tag,value,cls){
   const x=document.createElement(tag);x.textContent=value;x.className=cls||'';parent.append(x);return x;
  }
  function edit(parent,placeholder,value,commit){
   const x=element(parent,'input','','field');x.placeholder=placeholder;x.setAttribute('aria-label',placeholder);x.value=value;
   x.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();commit(x.value.trim())}};
   return x;
  }
  function button(parent,label,fn){
   const b=element(parent,'button',label,'chip-action');b.type='button';b.onclick=fn;return b;
  }
  function refresh(){onchange(groups,flat(groups));draw()}
  function draw(){
   el.replaceChildren();
   groups.forEach((g,i)=>{
    const box=element(el,'div','','category'),head=element(box,'div','','category-head');
    const name=edit(head,'Category name',g.name,()=>name.blur());
    name.oninput=()=>{g.name=name.value;onchange(groups,flat(groups))};
    button(head,'Remove group',()=>{groups.splice(i,1);refresh()});
    const row=element(box,'div','','chip-row');
    g.items.forEach((s,j)=>button(row,s+'  ×',()=>{g.items.splice(j,1);refresh()}));
    function commit(value){
     const seen=new Set(flat(groups).map(key));
     for(const s of value.split(/[,;\n]/).map(x=>x.trim()))if(s&&!seen.has(key(s))){g.items.push(s);seen.add(key(s))}
     refresh();el.querySelectorAll('.chip-row input')[i]?.focus();
    }
    const input=edit(row,'Add a skill, press Enter','',commit);
    button(row,'+ Add',()=>commit(input.value));
   });
   const row=element(el,'div','','category-head');
   function create(name){if(name.trim()){groups.push({name:name.trim(),items:[]});refresh();el.querySelector('.category:last-of-type input')?.focus()}}
   const next=edit(row,'New category','',create);button(row,'+ Add category',()=>create(next.value));
  }
  draw();
 }
 root.SkillGroups={group,flat,fromLines,mount};
 if(typeof module!=='undefined')module.exports=root.SkillGroups;
})(globalThis);
