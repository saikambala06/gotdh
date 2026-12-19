// Each newline in a saved description represents one logical bullet.
const marker=/^(?:[•●▪◆◦‣✓➢►▸\uf0b7\uf0a7\uf0d8*]|[-–—]\s+|\d+[.)]\s+)\s*/;
const role=/\b(engineer|developer|analyst|architect|manager|specialist|director|consultant|scientist|lead|designer|associate|intern|administrator|coordinator|accountant|nurse|technician|executive|officer|representative|supervisor|strategist|recruiter|writer|programmer|trainer|teacher|assistant|president|owner|principal|sde|sdet|qa|devops|tester|pharmacist|therapist|professor|physician|mechanic|attorney|lawyer|auditor|cashier|clerk|counselor|controller|chef|operator|architect|researcher|engineer)\b/i;
const starts=/^(?!(?:Marketing|Engineering|Accounting|Training|Recruiting|Consulting|Sales|United|Product|Reporting|Manufacturing|Banking|Trading)\b)(?:I |[A-Z][a-z]+(?:ed|ing)\b|Built\b|Led\b|Wrote\b|Grew\b|Ran\b|Drove\b|Won\b|Oversaw\b|Responsible for|Manage\b|Design\b|Develop\b|Build\b|Create\b|Support\b|Lead a\b)/;
const regions='Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|West Virginia|Washington|Wisconsin|Wyoming|District of Columbia|India|Canada|United States|United Kingdom|Australia|Germany|Singapore|England|Telangana|Karnataka|Maharashtra|Tamil Nadu|Uttar Pradesh|Ontario|British Columbia|United Arab Emirates';
const cities='New York City|New York|San Francisco|San Diego|Los Angeles|San Jose|Salt Lake City|New Delhi|Las Vegas|Jersey City|Kansas City|Palo Alto|St[.] Louis|San Antonio|San Mateo|San Ramon|Santa Clara|Santa Monica|Mountain View|Menlo Park|Long Beach|Oklahoma City|Des Moines|Virginia Beach|Baton Rouge|Little Rock|Charlotte|Los Gatos|North Brunswick|East Brunswick|West Palm Beach|Bangalore|Hyderabad|Bengaluru|Chennai|Mumbai|Pune|Gurugram|Noida|London|Toronto|Seattle|Redmond|Dallas|Atlanta|Austin|Chicago|Boston|Houston|Denver|(?:Fort|Ft[.]?|Saint|St[.]|Port|Lake|Mount|San|Santa|El|West|North|East|South) [A-Z][a-z]+';
const suffix=new RegExp('(?:^|[ ,])('+regions+'|'+cities+'|Remote|Hybrid)$','i');
const geo=new RegExp('(?:^|[ ,])((?:'+cities+'|'+regions+'|[\\p{L}.\'’-]+),\\s*(?:[A-Z]{2,3}|'+regions+')(?:,\\s*(?:USA?|United States|Canada|India))?)$','u');
function splitPlace(token){
 const geoMatch=token.match(geo);
 const regionOnly=token.match(suffix);
 // A company acronym followed by a state name is not a city/state pair.
 const match=regionOnly&&geoMatch&&/^(?:[A-Z]{2,6}|Inc|Ltd|LLC|Corp|Co),/.test(geoMatch[1])?regionOnly:geoMatch||regionOnly;
 if(!match||/^(?:Inc|LLC|Ltd|Corp|Co|PLC)$/i.test(match[1].split(',').at(-1).trim()))return [token,''];
 const before=clean(token.slice(0,match.index));
 if(/(?:bank of|university of|state of|city of|department of|county of|blue cross of|of|air)\s*$/i.test(before))return [token,''];
 return [before,match[1]];
}
const clean=s=>s.trim().replace(/^[|, –—-]+|[|, –—-]+$/g,'').trim();
function splitHeader(lines){
 const org=[],titles=[],places=[];
 for(let token of lines.flatMap(l=>l.replace(/\s+[–—-]\s+(FP&A)\s*$/i,' $1').split(/\s*(?:\||[–—]|\t|•|·)\s*|\s+(?:at|@|-)\s+|\s{2,}/))){
  token=clean(token);if(!token)continue;
  if(/\s+\((?:Remote|Hybrid|On-site)\)$/i.test(token)){
   const [base,place]=splitPlace(token.replace(/\s+\([^)]*\)$/,''));
   if(place){places.push(place+' '+token.match(/\([^)]*\)$/)[0]);token=base;if(!token)continue}
  }
  if(/^(?:location|city):/i.test(token)){places.push(token.replace(/^[^:]+:\s*/,''));continue}
  if(/^(?:role|position|designation|job title)\s*:/i.test(token)){titles.push(token.replace(/^[^:]+:\s*/,''));continue}
  const companyLabel=/^(?:employer|client|company|organization)\s*:/i.test(token);
  token=token.replace(/^(?:employer|client|company|organization|job title|role|position|designation)\s*:\s*/i,'');
  const [prefix,place]=splitPlace(token);
  if(place)places.push(place);
  token=prefix;
  if(companyLabel&&token){org.push(token);continue}
  if(/^(?:remote|hybrid|on[- ]?site)\b/i.test(token)){places.push(token);continue}
  if(!token)continue;
  for(const piece of token.split(/,\s+(?!(?:Inc|LLC|Ltd|Corp)\b)/i)){
   if(role.test(piece)&&!titles.length&&!/\b(?:Inc|Ltd|LLC|Corp|PLC)\.?$/i.test(piece))titles.push(piece);
   else org.push(piece);
  }
 }
 if(!titles.length&&org.length>1&&!lines.some(x=>/^(?:company|employer|client):/i.test(x)))titles.push(org.shift());
 if(!titles.length&&org.length===1&&!places.length&&!lines.some(x=>/^(?:company|client|employer|organization):/i.test(x)))titles.push(org.shift());
 if(org.length>1&&!places.length&&!lines.some(x=>/^(?:company|employer|client):/i.test(x)))places.push(org.pop());
 return {role:titles.join(' '),company:org.join(' '),location:places.join(' · ')};
}
function bullets(lines){
 const out=[];
 let pending=false;
 for(let s of lines){
  s=s.trim();if(!s)continue;
  const marked=marker.test(s)||pending;
  s=s.replace(marker,'').trim();pending=!s;if(!s)continue;
  const prev=out.at(-1)||'';
  const continuation=/[,/(&-]$|\b(?:and|of|to|from|with|for|on|the|in|using|across|by|including)$/i.test(prev)||/^[a-z]|^(?:And|Or|Including|Using|With|Across)\s/.test(s);
  if(!prev||marked||(!continuation&&(starts.test(s)||/[.!?]$/.test(prev))))out.push(s);
  else out[out.length-1]=prev+(/-$/.test(prev)?'':' ')+s;
 }
 return out;
}
function parseWork(lines,date){
 const rows=lines.filter(Boolean).flatMap(x=>x.split(/(?=[•●▪\uf0b7])/)).map(x=>x.trim().replace(/[ \t\u00a0]{3,}/g,'  ')).filter(Boolean);
 const anchors=[];
 for(let i=0;i<rows.length;i++){
  const x=rows[i],d=date(x);
  if(/^(?:duration|dates|period|tenure)\s*:/i.test(x))rows[i]=x.replace(/^[^:]+:\s*/,'');
  if(/\b(?:from|during|between)\s+(?:[A-Za-z]+\s+)?\d{4}/i.test(x)&&!role.test(x))continue;
  if(!d.matchText||marker.test(x)||x.length>180||(!role.test(x)&&starts.test(x)))continue;
  const prev=anchors.at(-1);
  let start=i;
  let hasTitle=role.test(x),hasOrg=!!clean(rows[i].replace(d.matchText,''))&&!hasTitle;
  for(let j=i-1;j>=(prev?prev.end+1:0)&&i-j<=3;j--){
   const v=rows[j];
   if(marker.test(v)||v.length>95||starts.test(v)||/[.!?]$/.test(v)&&!/(Inc|Corp|Ltd)\.$/i.test(v))break;
   if(hasOrg&&hasTitle&&!/^(?:company|client|employer|location|city|organization):/i.test(v)&&!geo.test(v)&&!suffix.test(v)&&!/^remote$/i.test(v))break;
   if(prev&&!role.test(v)&&!/^((?:company|client|employer|location|city|organization):)/i.test(v)&&!geo.test(v)&&!suffix.test(v)&&!hasTitle&&j===i-1&&!role.test(rows[j-1]||''))break;
   start=j;
   if(role.test(v))hasTitle=true;else if(splitPlace(v)[0])hasOrg=true;
  }
  let end=i;
  if(!hasTitle&&role.test(rows[i+1]||'')&&!marker.test(rows[i+1])&&!starts.test(rows[i+1])&&!date(rows[i+1]).matchText)end++;
  if(!hasOrg&&rows[end+1]&&!/^(?:integrate|test|execute|track|collaborate|write|implement|maintain|provide|review|perform|work|troubleshoot|automate|assist|ensure|analyze|conduct|coordinate)\s/i.test(rows[end+1])&&!/^(?:responsibilities|duties|overview|environment|projects?|team size|technologies|tools|summary|key achievements|client description|description)\b/i.test(rows[end+1])&&!marker.test(rows[end+1])&&!starts.test(rows[end+1])&&!date(rows[end+1]).matchText&&rows[end+1].length<65&&!/[.!?]$/.test(rows[end+1]))end++;
  const next=rows[end+1];
  if(next&&!marker.test(next)&&!date(next).matchText&&( /^location:/i.test(next)||!splitPlace(next)[0]))end++;
  anchors.push({start,end,d});
 }
 if(!anchors.length&&rows.length)anchors.push({start:0,end:rows[1]&&!marker.test(rows[1])&&!starts.test(rows[1])&&rows[1].length<70?1:0,d:{startDate:'',endDate:'',matchText:''}});
 return anchors.map(({start,end,d},i)=>{
  const header=rows.slice(start,end+1).map(v=>v.replace(d.matchText,'')).filter(v=>!marker.test(v)&&!/^(\d+|page \d+|responsibilities|duties|overview|description|professional experience|work experience|experience)\s*:?$/i.test(v));
  const current=/present|current|now|ongoing/i.test(d.endDate);
  return {...splitHeader(header),startDate:d.startDate,endDate:current?'':d.endDate,current,description:bullets(rows.slice(end+1,anchors[i+1]?.start)).join('\n')};
 });
}
// Keep category and value parsing together so wrapped rows have the same owner.
function readSkills(lines){
 const skills=[],prior=[],seen=new Set();
 let current=null;
 const raw=lines.join('\n').replace(/\b(Power|Microsoft|Azure|Delta|Spark|Data|Amazon|Google|Visual Studio|SQL|Test|Selenium|Rest)\s*\n\s*(BI|Fabric|DevOps|Lake|SQL|Factory|Web Services|Cloud|Code|Server|Automation|WebDriver|Assured)\b/gi,'$1 $2');
 for(let line of raw.split(/\n|;\s*(?=[\w &/]{2,45}:)/)){
  line=line.replace(/^[•▪●◆➢\uf0b7*\s-]+/,'').trim();
  if(/\b(?:no experience|not familiar|not proficient|currently learning|would like to learn|interested in learning|seeking a|lack of experience|without experience|not used|not required)\b/i.test(line))continue;
  if(!line||/^page \d+|^https?:|@[\w.-]+\./i.test(line))continue;
  if(/^(?:summary|i |we |built |led |worked |assisted |responsible |about |references|contact|email|phone|address|responsibilities|duties|project:|client:|employer|company|location|duration|title|role|gpa|page \d+|experience with |developed |implemented |created |managed |delivered |designed )/i.test(line)&&!/^project management\b/i.test(line))continue;
  const h=line.match(/^([^:;,|\t]{1,64}?)(?:\s*:\s*|\s+[–—-]\s+|\t+)(.*)$/);
  const label=/^(?:(?:testing|automation|test automation|programming|scripting|cloud|development|api|database|version control|build|ci\/cd|project management|web|reporting|other|devops|data|operating|bug tracking|defect tracking|performance testing|test management|mobile|frontend|backend|qa)\s+)?(?:tools|languages|databases?|cloud|frameworks|platforms|technologies|methodologies|systems|libraries|skills|environments|automation|devops|testing|version control|ci\/cd|browsers)$/i;
  if((h&&(line.includes(':')||label.test(h[1])))||(label.test(line)&&!/^ci\/cd$/i.test(line))){
   current={name:(h?h[1]:line).trim(),items:[]};prior.push(current);
   line=h?h[2]:'';
  }
  const values=line.replace(/\(([^()]*)\)/g,(_,a)=>/^(?:advanced|expert|intermediate|proficient|basic|beginner|working knowledge|\d+.*years?)$/i.test(a)?'':', '+a+', ');
  for(let part of values.split(/[,;|•▪●◆\uf0b7\n\t]|\s+\/\s+|\s{2,}/)){
   part=part.trim().replace(/^(?:[-*·]\s*|and\s+)/i,'').replace(/[.]$/,'').trim();
   if(!part||/https?:|@|\b(?:19|20)\d{2}\b|\d+\+?\s*(?:years?|yrs?)|\b(?:learning|exposure to|beginner in|working on|knowledge of|experience in)\b/i.test(part)||part.length>100||/^(\d+|n\/a|etc|and|advanced|intermediate|basic|expert|beginner|proficient|novice|familiar)$/i.test(part)||/^(?:worked|built|developed|managed|performed|created|responsible for|experience (?:in|with)|references|i am|page \d+)\b/i.test(part)||part.split(/\s+/).length>9)continue;
   const key=part.toLowerCase().replace(/\s+/g,' ');
   if(seen.has(key))continue;
   seen.add(key);skills.push(part);current?.items.push(part);
  }
 }
 return {skills,skillGroups:require('../public/js/groups').group(skills,prior)};
}
function parseSkills(lines){return readSkills(lines).skills}
module.exports={splitPlace,readSkills,parseWork,parseSkills,bullets,splitHeader};
