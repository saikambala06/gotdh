/**
 * Rule-based resume parser.
 * Local import does not require a model key.
 * Handles most common resume layouts including ATS-formatted, modern, and dense formats.
 */
const { cleanSkill } = require('./skillUtils');

// ─── Section header patterns ──────────────────────────────────────────────────

const SECTION_HEADERS = {
  summary:        /^(summary|professional\s+summary|objective|career\s+objective|profile|about\s+me|professional\s+profile|executive\s+summary)$/i,
  experience:     /^(experience|employment|professional background|work history|professional employment|work\s+experience|employment\s+history|professional\s+experience|relevant\s+experience|career\s+history|work\s+history)$/i,
  education:      /^(education|academic\s+(background|history)|educational\s+(background|qualifications))$/i,
  skills:         /^(skills|technical competencies|technical proficiencies|technology stack|tech stack|technical toolkit|technical skill set|skills & expertise|technical strengths|technical summary|technical skills and tools|areas of expertise|technical and professional skills|technical\s+(?:skills|expertise|proficiencies)|skills\s+(?:summary|and tools)|core\s+competencies|key\s+skills|skill\s+set|technologies|tools?\s+&\s+technologies?)$/i,
  projects:       /^(projects?|personal\s+projects?|key\s+projects?|notable\s+projects?)$/i,
  certifications: /^(certifications?|certificates?|licenses?\s*(&\s*certifications?)?)$/i,
  achievements:   /^(achievements?|awards?|honors?|honours?|accomplishments?)$/i,
  languages:      /^(languages?)$/i,
  publications:   /^(publications?)$/i,
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

const MONTH_PAT = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const DATE_RE = new RegExp(
  `(${MONTH_PAT}\\.?\\s*\\d{4}|\\d{1,2}/\\d{4}|\\d{4})\\s*[-–—~to]+\\s*(Present|Current|Now|Ongoing|${MONTH_PAT}\\.?\\s*\\d{4}|\\d{1,2}/\\d{4}|\\d{4})`,
  'i'
);

function extractDateRange(text) {
  const m = text.match(DATE_RE);
  if (!m) return { startDate: '', endDate: '', matchText: '' };
  return { startDate: m[1].trim(), endDate: m[2].trim(), matchText: m[0] };
}

// ─── Bullet detection ─────────────────────────────────────────────────────────

// Common resume action verbs that start bullet points
const ACTION_VERBS = /^(Achieved|Administered|Analyzed|Architected|Automated|Built|Championed|Collaborated|Conducted|Configured|Created|Defined|Delivered|Deployed|Designed|Developed|Drove|Enhanced|Established|Executed|Facilitated|Implemented|Improved|Increased|Integrated|Launched|Led|Maintained|Managed|Mentored|Migrated|Monitored|Negotiated|Optimized|Orchestrated|Participated|Performed|Planned|Reduced|Responsible|Revamped|Reviewed|Shipped|Spearheaded|Standardized|Streamlined|Supported|Troubleshot|Worked|Wrote)\b/i;

function isBulletLine(line) {
  if (!line) return false;
  const t = line.trim();
  // Explicit bullet marker
  if (/^[-•*▪▸\u2022\u25AA\u25CF\u2713\u2714\u25BA\u27A2\u27B3]/.test(t)) return true;
  // Numbered bullet: "1." or "1)"
  if (/^\d+[.)]\s/.test(t)) return true;
  // Starts with an action verb
  if (ACTION_VERBS.test(t)) return true;
  return false;
}

// ─── Block splitter ───────────────────────────────────────────────────────────

function splitBlocks(lines) {
  const blocks = [];
  let current = [];
  for (const line of lines) {
    if (line === '') {
      if (current.length) { blocks.push(current); current = []; }
    } else {
      current.push(line);
    }
  }
  if (current.length) blocks.push(current);
  return blocks;
}

// ─── List splitter ────────────────────────────────────────────────────────────

function splitList(lines) {
  return lines
    .filter(Boolean)
    .join('\n')
    .split(/\n|•|\u2022|;|\|/)
    .flatMap(s => s.split(/,(?!\s*\d)/).map(t => t.trim()))  // split on commas unless followed by digit
    .map(s => s.replace(/^[-*]\s*/, '').trim())
    .filter(s => s && s.length > 0 && s.length < 80);
}

// ─── Name extraction ──────────────────────────────────────────────────────────

function extractName(nonEmpty) {
  // The name is usually the very first line: short, no @ or digits, not a section header
  for (const line of nonEmpty.slice(0, 6)) {
    const t = line.trim().replace(/^name:\s*/i,'');
    if(/,|\b(?:resume|curriculum vitae|engineer|developer|manager|analyst|consultant|architect|scientist|tester|designer|specialist|remote|hybrid)\b/i.test(t))continue;
    if (
      t.length >= 2 &&
      t.length < 60 &&
      !/@/.test(t) &&
      !/https?:\/\//i.test(t) &&
      !/\d{3,}/.test(t) &&       // no long digit runs (phone numbers)
      !/[|•·]/.test(t) &&        // not a pipe-separated contact line
      !/^\s*(summary|experience|education|skills|projects|certifications?)\s*$/i.test(t)
    ) {
      // Looks like a name — typically 2-4 words, each capitalised
      const words = t.split(/\s+/);
      if (words.length >= 2 && words.length <= 5 && words.every(w => /^[A-Z]/.test(w))) {
        return t;
      }
      // Or ALL CAPS name
      if (t === t.toUpperCase() && words.length >= 2) return t;
      // Fallback: first short non-contact line
      if (words.length >= 2) return t;
    }
  }
  return '';
}

// ─── Location extraction ──────────────────────────────────────────────────────

const LOCATION_RE = /\b([A-Za-z][A-Za-z.\s]{1,25},\s*(?:[A-Z]{2}|[A-Za-z]{3,20}))\b/;

function extractLocation(nonEmpty) {
  for (const line of nonEmpty.slice(0, 10)) {
    // NOTE: comma is deliberately NOT a split delimiter here — LOCATION_RE
    // matches a "City, ST" pattern that needs its own internal comma intact.
    // Splitting on comma first (as this used to) breaks "San Francisco, CA"
    // into "San Francisco" and "CA" before the regex ever sees it, so a
    // location that's only separated from the rest of the line by pipes or
    // bullets (not further comma-split) would never match.
    const segments = line.split(/[|•·]/).map(s => s.trim()).filter(Boolean);
    for (const seg of segments) {
      if (/@/.test(seg) || /https?:\/\//i.test(seg) || /linkedin/i.test(seg)) continue;
      const m = seg.match(LOCATION_RE);
      if (m && !/\b(?:java|python|sql|skills|javascript|testing)\b/i.test(seg)) return m[0];
    }
  }
  return '';
}

// ─── Experience parser ────────────────────────────────────────────────────────

/**
 * Parse a single experience block (list of text lines for one job) into
 * { role, company, location, startDate, endDate, current, description }.
 */
function parseExpBlock(block) {
  // Find which line has the date range — everything before it is the header
  let dateLineIdx = block.findIndex(l => extractDateRange(l).matchText);
  const headerLines = dateLineIdx === -1 ? [block[0] || ''] : block.slice(0, dateLineIdx + 1);
  let bulletLines   = dateLineIdx === -1 ? block.slice(1) : block.slice(dateLineIdx + 1);

  const headerJoined = headerLines.join(' | ');
  const dateInfo = extractDateRange(headerJoined);
  const headerNoDate = dateInfo.matchText
    ? headerJoined.replace(dateInfo.matchText, '').trim().replace(/[\s|,–—-]+$/, '')
    : headerJoined;

  // Split header into role / company / location
  // Common separators: " at ", " @ ", " – ", " | ", ","
  let parts = headerNoDate
    .split(/\s+at\s+|\s+@\s+|\s*[|–—]\s*|,/)
    .map(s => s.trim())
    .filter(Boolean);

  // If only one part, the company line may be the first bullet line
  if (parts.length < 2 && bulletLines.length) {
    const possibleCompany = bulletLines[0];
    if (
      possibleCompany &&
      !isBulletLine(possibleCompany) &&
      !extractDateRange(possibleCompany).matchText &&
      possibleCompany.length < 80
    ) {
      const extra = possibleCompany.split(/,\s*|\s*[|–—]\s*/).map(s => s.trim()).filter(Boolean);
      parts = [...parts, ...extra];
      bulletLines = bulletLines.slice(1);
    }
  }

  // Build description: every bullet line, cleaned of bullet markers
  const descLines = bulletLines
    .filter(Boolean)
    .map(l => l.replace(/^[-•*▪▸\u2022\u25AA\u25CF]\s*/, '').trim())
    .filter(Boolean);

  return {
    role:      parts[0] || headerLines[0] || '',
    company:   parts[1] || '',
    location:  parts.slice(2).join(', '),
    startDate: dateInfo.startDate,
    endDate:   dateInfo.endDate,
    current:   /present|current|now/i.test(dateInfo.endDate),
    description: descLines.join('\n')
  };
}

// ─── Education parser ─────────────────────────────────────────────────────────

const degreePattern=/^(?:bachelor(?:'s|’s|s)?|master(?:'s|’s|s)?|associate(?:'s|’s|s)?|doctor(?:ate)?|diploma|high school diploma|ph\.?d|[bm]\.?(?:tech|eng|sc|s|a|e|ba|ca|com|ed)|emba|bfa|bba|llb|md)\b/i;
const schoolPattern=/\b(university|college|school|institute|polytechnic|academy|universidad|université|universität|IIT|MIT|NIT|BITS)\b/i;
const yearEnd=new RegExp('(?:^|[ ,])((?:'+MONTH_PAT+'\\.?\\s+)?(?:19|20)\\d{2})\\s*$','i');
function readEducation(lines){
 const result=[];
 let row;
 const start=()=>row={school:'',degree:'',field:'',location:'',startDate:'',endDate:'',current:false,description:''};
 start();
 function finish(){
  if(row.school||row.degree||row.description||row.field)result.push(row);
  start();
 }
 const trim=s=>s.replace(/^[,\s|·•–—-]+|[,\s|·•–—-]+$/g,'');
 for(const line of lines){
  if(!line)continue;
  const parts=line.replace(/^(?:graduation date|graduated|expected graduation|completed|dates|duration)\s*:?\s+/i,'').replace(/\s+from\s+(?=.*(?:university|college|school|institute))/i,'|')
    .replace(/,\s*(?=(?:Bachelor|Master|Ph\.?D|[BM]\.?(?:Tech|Sc|S|A|BA)\b))/i,'|')
    .split(/\s*[|•·\t]\s*|\s{2,}/);
  for(let part of parts){
   let value=trim(part);if(!value)continue;
   const d=extractDateRange(value);
   const end=!d.matchText&&value.match(yearEnd);
   value=trim(value.replace(d.matchText||end?.[0]||'',''));
   const degree=degreePattern.test(value)||/^degree:/i.test(value);
   const school=!degree&&schoolPattern.test(value)&&!/^coursework|^gpa/i.test(value);
   if((school&&row.school)||(degree&&row.degree)||((degree||school)&&row.degree&&row.school&&row.endDate))finish();
   if(d.matchText){row.startDate=d.startDate;row.endDate=d.endDate;row.current=/present|current|ongoing|now/i.test(d.endDate);if(row.current)row.endDate=''}
   else if(end)row.endDate=end[1];
   if(!value)continue;
   if(degree){
    value=value.replace(/^degree:\s*/i,'');
    const pair=value.split(/,\s+|\s+[–—-]\s+/);
    if(pair.length>1&&schoolPattern.test(pair.at(-1)))row.school=pair.pop();
    const [name,...field]=pair.join(' in ').split(/\s+in\s+/i);
    row.degree=name;row.field=field.join(' in ');continue;
   }
   if(/^(?:major|field of study|specialization):/i.test(value)){row.field=value.replace(/^[^:]+:\s*/,'');continue}
   const [before,place]=require('./work').splitPlace(value);
   if(school){
    row.school=(before||value).replace(/^(?:school|university|institution):\s*/i,'');
    if(before&&place)row.location=place;
   }else if(place&&!before)row.location=place;
   else if(/^location:/i.test(value))row.location=value.replace(/^location:\s*/i,'');
   else if(row.degree&&!row.field&&/^(?:computer science|information technology|business administration|data science|mathematics|finance|accounting|software engineering)$/i.test(value))row.field=value;
   else row.description=[row.description,value].filter(Boolean).join('\n');
  }
 }
 finish();return result;
}

// ─── Main parse function ──────────────────────────────────────────────────────

function parseResumeText(rawText) {
  const text    = (rawText || '').replace(/\r/g, '');
  const lines = text.split('\n').flatMap(l=>{
    const parts=l.trim().match(/^([^:]{2,40}):\s*(.*)$/);
    if(parts && !(/^languages$/i.test(parts[1])&&parts[2]&&/python|java|sql|c\+\+|scala|typescript/i.test(parts[2])) && Object.values(SECTION_HEADERS).some(re=>re.test(parts[1]))) return [parts[1],parts[2]].filter(Boolean);
    return [l.trim()];
  });
  const nonEmpty = lines.filter(Boolean);

  // ── Contact info ──
  const emailMatch   = text.match(/[\w.+'-]+@[\w-]+\.[\w.-]+/);
  const phoneMatch = text.split('\n').map(l=>l.match(/(\+?\d[\d ().-]{7,}\d)/)).find(m=>m && m[0].replace(/\D/g,'').length>=9 && !DATE_RE.test(m[0]));
  const linkedinMatch = text.match(/(https?:\/\/)?(www\.)?linkedin\.com\/[^\s,;)<]+/i);
  const urlMatches   = text.match(/https?:\/\/[^\s,;)<]+/g) || [];
  const portfolio    = urlMatches.find(u => !/linkedin\.com/i.test(u)) || '';

  const firstSection = nonEmpty.findIndex(l=>Object.values(SECTION_HEADERS).some(re=>re.test(l)));
  const header = firstSection<0 ? nonEmpty.slice(0,5) : nonEmpty.slice(0,firstSection);
  const name = extractName(header);
  const contact=header.join('\n');
  const location = extractLocation(header);

  // ── Section bucketing ──
  let current = null;
  const sections = {};

  for (const [rowIndex,rawLine] of lines.entries()) {
    const line = rawLine.trim();
    if (!line) {
      if (current) sections[current].push('');
      continue;
    }
    if(/^(?:references|personal details|declaration|hobbies|interests|additional information|professional references|personal information|extracurricular activities)\s*:?$/i.test(line)){current=null;continue}
    let matched = null;
    for (const [key, re] of Object.entries(SECTION_HEADERS)) {
      if (re.test(line)) { matched = key; break; }
    }
    if(current==='skills' && matched==='languages' && /python|java|sql|c\+\+|scala|typescript|golang|ruby|php|bash/i.test(lines[rowIndex+1]||''))matched=null;
    if (matched) {
      current = matched;
      sections[current] = sections[current] || [];
      continue;
    }
    if (current) {
      sections[current] = sections[current] || [];
      sections[current].push(line);
    }
  }

  // Trim leading/trailing blank-line markers
  for (const k of Object.keys(sections)) {
    while (sections[k].length && sections[k][0] === '') sections[k].shift();
    while (sections[k].length && sections[k][sections[k].length - 1] === '') sections[k].pop();
  }

  // ── Skills ──
  const {readSkills,parseWork}=require('./work');
  const skillRows=[...(sections.skills||[])];
  for(const line of [...sections.experience||[],...sections.projects||[]]){
    if(/^\s*(?:environment|tech stack|technologies used|tools used|tools & technologies|testing tools|technology stack)\s*:/i.test(line))skillRows.push(line);
  }
  const {skills,skillGroups}=readSkills(skillRows);
  const experience=parseWork(sections.experience||[],extractDateRange);

  const education=readEducation(sections.education||[]);

  // ── Projects ──
  const projects = (sections.projects ? splitBlocks(sections.projects) : []).map(block => ({
    name: block[0] || '',
    link: (block.join(' ').match(/https?:\/\/[^\s,;)<]+/) || [''])[0],
    description: block.slice(1).join(' ').trim()
  }));

  // ── Certifications ──
  const certifications = (sections.certifications || []).filter(Boolean).map(line => ({
    name:   line.replace(DATE_RE, '').trim(),
    issuer: '',
    date:   (() => { const d = extractDateRange(line); return d.endDate || d.startDate || ''; })()
  }));

  // ── Other ──
  const publications = (sections.publications || []).filter(Boolean).map(line => ({
    title: line,
    link:  (line.match(/https?:\/\/[^\s,;)<]+/) || [''])[0],
    date:  ''
  }));

  const summary = sections.summary
    ? sections.summary.filter(Boolean).join(' ').trim()
    : '';

  const achievements = (sections.achievements || []).filter(Boolean);
  const languages    = sections.languages ? splitList(sections.languages) : [];

  return {
    personal: {
      name,
      email:     emailMatch && contact.includes(emailMatch[0]) ? emailMatch[0] : '',
      phone:     phoneMatch && contact.includes(phoneMatch[0]) ? phoneMatch[0].trim() : '',
      location,
      linkedin:  linkedinMatch && contact.includes(linkedinMatch[0]) ? linkedinMatch[0] : '',
      portfolio:contact.includes(portfolio)?portfolio:''
    },
    summary,
    experience,
    education,
    skills, skillGroups,
    projects,
    certifications,
    achievements,
    languages,
    publications
  };
}

// ─── DOCX text normaliser ─────────────────────────────────────────────────────
// Mammoth puts a blank line after EVERY paragraph; collapse single blank lines
// to single newlines so section detection works correctly.
function normalizeDocxText(text) {
  const tokens = text.split(/(\n+)/);
  let out = '';
  for (const tok of tokens) {
    if (/^\n+$/.test(tok)) {
      // 3+ newlines = real paragraph break; 1-2 = paragraph end, treat as single \n
      out += tok.length >= 3 ? '\n\n' : '\n';
    } else {
      out += tok;
    }
  }
  return out;
}

module.exports = { parseResumeText, normalizeDocxText };
