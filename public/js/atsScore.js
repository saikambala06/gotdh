// SKVK Assistant — skills taxonomy
// A curated dictionary of skills/tools/certs we scan job descriptions for.
// Kept as a flat list of { name, pattern } so content.js can regex-match
// case-insensitively on word boundaries without pulling in a dependency.

(function (global) {
  const RAW_SKILLS = [
    // Data / ML / AI
    'Machine learning', 'Deep learning', 'Data science', 'Data analysis', 'Data engineering',
    'Natural language processing', 'Computer vision', 'MLOps', 'ML Ops', 'Generative AI',
    'LLM', 'Large language models', 'AI/ML application development', 'Statistical modeling',
    'Statistical segmentation methodologies', 'A/B testing', 'Predictive modeling',
    'Feature engineering', 'Reinforcement learning', 'Neural networks', 'Recommendation systems',
    'Time series analysis', 'Forecasting', 'Data visualization', 'ETL', 'Data pipelines',
    'Data warehousing', 'Data governance', 'Big Data',

    // Languages
    'Python', 'R', 'SQL', 'Java', 'JavaScript', 'TypeScript', 'C++', 'C#', 'Go', 'Scala',
    'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'MATLAB', 'Bash', 'Programming languages',

    // Frameworks / libraries
    'TensorFlow', 'PyTorch', 'Keras', 'scikit-learn', 'Pandas', 'NumPy', 'Spark', 'PySpark',
    'Hadoop', 'React', 'Angular', 'Vue', 'Node.js', 'Django', 'Flask', 'FastAPI', '.NET',
    'Spring Boot',

    // Cloud / infra
    'AWS', 'Amazon Web Services', 'Azure', 'Google Cloud Platform', 'GCP', 'Databricks',
    'Snowflake', 'Kubernetes', 'Docker', 'Terraform', 'CI/CD', 'Airflow', 'Kafka',
    'AWS Certified Data Analytics', 'AWS Certified Solutions Architect',

    // Databases
    'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Oracle', 'DynamoDB', 'Cassandra', 'BigQuery',
    'Redshift', 'NoSQL',

    // Tools
    'Tableau', 'Power BI', 'Looker', 'Excel', 'Jira', 'Git', 'GitHub', 'GitLab',

    // Business / soft
    'Project management', 'Product management', 'Stakeholder management', 'Agile', 'Scrum',
    'Kanban', 'Cross-functional collaboration', 'Communication skills', 'Leadership', 'Consulting',
    'Enterprise software', 'Business intelligence', 'Risk management', 'Financial modeling',
    'Vendor management', 'Change management', 'Strategic planning', 'Operations management',
    'Supply chain management', 'Process improvement', 'Budgeting',

    // Office / productivity / collaboration tools
    'Microsoft Office', 'Microsoft Word', 'PowerPoint', 'Google Workspace', 'Google Sheets',
    'Slack', 'Asana', 'Trello', 'Notion', 'Confluence', 'Monday.com', 'Airtable', 'Zoom',
    'SharePoint', 'Outlook',

    // Sales / CRM / marketing
    'Salesforce', 'HubSpot', 'CRM', 'Lead generation', 'Cold calling', 'Account management',
    'Business development', 'Negotiation', 'Sales forecasting', 'Pipeline management',
    'Customer relationship management', 'SEO', 'SEM', 'Google Analytics', 'Google Ads',
    'Facebook Ads', 'Content marketing', 'Email marketing', 'Social media marketing',
    'Copywriting', 'Marketing automation', 'Marketo', 'Mailchimp', 'Brand management',
    'Market research', 'Growth marketing', 'Public relations',

    // Design / creative
    'UX design', 'UI design', 'UX/UI design', 'Figma', 'Sketch', 'Adobe XD', 'InVision',
    'Wireframing', 'Prototyping', 'User research', 'Usability testing', 'Adobe Creative Suite',
    'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro', 'Canva',
    'Graphic design', 'Video editing', 'Typography',

    // Customer support / service
    'Customer service', 'Customer support', 'Technical support', 'Zendesk', 'Intercom',
    'Help desk', 'Ticketing systems', 'Live chat support',

    // HR / recruiting
    'Recruiting', 'Talent acquisition', 'Onboarding', 'HRIS', 'Workday', 'Payroll',
    'Employee relations', 'Performance management', 'Compensation and benefits',
    'Applicant tracking systems', 'DEI',

    // Finance / accounting
    'QuickBooks', 'SAP', 'GAAP', 'Bookkeeping', 'Accounts payable', 'Accounts receivable',
    'Financial analysis', 'Financial reporting', 'Forecasting', 'Auditing', 'Tax preparation',
    'Bloomberg Terminal', 'Underwriting',

    // Healthcare
    'EHR', 'EMR', 'HIPAA', 'Patient care', 'Clinical research', 'ICD-10', 'CPT coding',
    'Medical terminology', 'Nursing', 'Phlebotomy', 'BLS', 'CPR certification',

    // Legal
    'Contract review', 'Legal research', 'Litigation', 'Compliance', 'Regulatory compliance',
    'Paralegal',

    // Manufacturing / operations / logistics
    'Lean manufacturing', 'Quality assurance', 'Quality control', 'Inventory management',
    'Warehouse management', 'Forklift operation', 'OSHA', 'Logistics',

    // Engineering (non-software)
    'AutoCAD', 'SolidWorks', 'Mechanical engineering', 'Electrical engineering',
    'Civil engineering',

    // Education
    'Curriculum development', 'Classroom management', 'Lesson planning', 'Tutoring',

    // Additional common tech tools not already covered above
    'HTML', 'CSS', 'REST API', 'GraphQL', 'Microservices', 'Linux', 'Selenium', 'Jenkins',
    'Ansible', 'Elasticsearch', 'Firebase', 'Webpack', 'Unit testing',

    // Certifications / degrees (used for highlight detection too)
    'PMP', 'CFA', 'Six Sigma', "Bachelor's degree", "Master's degree", 'MBA', 'PhD', 'CPA',
    'SHRM'
  ];

  function toPattern(term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Loose word boundaries so "ML Ops" / "AWS" etc. still match against
    // punctuation-heavy job description text.
    return new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?:$|[^a-zA-Z0-9])`, 'i');
  }

  // A handful of skill names are also ordinary English words/fragments, so a
  // plain word-boundary match produces confident-looking false positives:
  //   "Go"  matches "...go the extra mile", "...go above and beyond"
  //   "R"   matches "...R&D team", "Sr. Engineer" (word-boundary-only checks
  //         would treat the punctuation next to "R&D" as a boundary too)
  // For these, require the token to be bounded by the punctuation an actual
  // skills list would use (comma, semicolon, colon, slash, pipe, brackets,
  // line breaks) instead of by ordinary prose. This trades a little recall
  // (a bare prose mention like "5 years of experience with Go" won't match)
  // for a lot fewer wrong-looking matches, which is the better trade-off
  // here since most job posts list stack/tools as a punctuated list anyway.
  // Add more names to STRICT_TOKENS if they turn out to be similarly ambiguous.
  const STRICT_TOKENS = new Set(['Go', 'R']);

  function strictTokenPattern(term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const boundary = '[\\n,;:/|()]';
    return new RegExp(`(?:^|${boundary})\\s*${escaped}\\s*(?=${boundary}|$)`, 'im');
  }

  // "Go" gets one extra allowance: an immediately-following "(Golang)" is
  // unambiguous no matter what precedes it (nobody writes "let's go (Golang)
  // grab lunch"), so that specific phrasing is recognized even in prose,
  // where the general list-style boundary rule above wouldn't otherwise match.
  const CUSTOM_PATTERNS = {
    Go: new RegExp(`${strictTokenPattern('Go').source}|\\bGo(?=\\s*\\(\\s*golang\\s*\\))`, 'im')
  };

  const SKILLS_TAXONOMY = RAW_SKILLS.map((name) => ({
    name,
    pattern: CUSTOM_PATTERNS[name] || (STRICT_TOKENS.has(name) ? strictTokenPattern(name) : toPattern(name))
  }));

  // ── Skill name cleanup & matching ──────────────────────────────────────
  //
  // Resumes sometimes store skills with a leftover category label, e.g.
  // "Languages: Python" instead of "Python" (an artifact of how a resume's
  // "Skills" section gets split during parsing). cleanSkill() strips that
  // so both display and matching see the real skill name — this mirrors
  // utils/skillUtils.js on the server side.
  function cleanSkill(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    const withoutLabel = s.replace(/^[A-Za-z][A-Za-z&/+ ]{1,28}:\s*(?=\S)/, '').trim();
    if (withoutLabel) s = withoutLabel;
    s = s.replace(/^[-*•\u2022\u25AA\u25CF\u25BA\u27A2\u27B3▪▸]\s*/, '').trim();
    return s;
  }

  // A curated alias map so common abbreviations/spelling variants still
  // count as the same skill WITHOUT falling back to loose substring
  // matching — substring matching incorrectly treats "Java" as matching
  // "JavaScript" (JavaScript contains "Java"), or "Go" as matching "Django"
  // (Django ends in "go"), which is precisely the kind of "matched skill"
  // mismatch that looks obviously wrong to a candidate reviewing the panel.
  const SKILL_ALIASES = {
    'js': 'javascript', 'javascript': 'javascript',
    'ts': 'typescript', 'typescript': 'typescript',
    'k8s': 'kubernetes', 'kubernetes': 'kubernetes',
    'gcp': 'google cloud platform', 'google cloud platform': 'google cloud platform', 'google cloud': 'google cloud platform',
    'aws': 'amazon web services', 'amazon web services': 'amazon web services',
    'ml': 'machine learning', 'machine learning': 'machine learning',
    'nlp': 'natural language processing', 'natural language processing': 'natural language processing',
    'postgres': 'postgresql', 'postgresql': 'postgresql',
    'mongo': 'mongodb', 'mongodb': 'mongodb',
    'node': 'node.js', 'nodejs': 'node.js', 'node.js': 'node.js',
    'golang': 'go', 'go': 'go',
    'dotnet': '.net', '.net': '.net',
    'ci/cd': 'ci/cd', 'cicd': 'ci/cd', 'ci cd': 'ci/cd',
    'ms office': 'microsoft office', 'microsoft office': 'microsoft office',
    'gsuite': 'google workspace', 'google suite': 'google workspace', 'google workspace': 'google workspace',
    'crm software': 'crm', 'crm': 'crm',
    'ppt': 'powerpoint', 'powerpoint': 'powerpoint', 'microsoft powerpoint': 'powerpoint',
    'ux': 'ux design', 'ux design': 'ux design', 'user experience design': 'ux design',
    'ui': 'ui design', 'ui design': 'ui design', 'user interface design': 'ui design'
  };

  function canonicalSkill(raw) {
    const norm = cleanSkill(raw).toLowerCase();
    return SKILL_ALIASES[norm] || norm;
  }

  // Exact (post-canonicalisation) match — replaces the old bidirectional
  // .includes() check, which matched any skill that merely contained (or
  // was contained by) another as a substring.
  function skillsMatch(a, b) {
    const ca = canonicalSkill(a);
    const cb = canonicalSkill(b);
    return !!ca && ca === cb;
  }

  // Signals used to build the "Key Highlights" chips (benefits, sponsorship, work model).
  const HIGHLIGHT_RULES = [
    { label: 'H1B Sponsor Likely', test: /\bh-?1b\b.{0,40}\b(sponsor|sponsorship)\b|\bsponsor(ship)?\b.{0,40}\bh-?1b\b|visa sponsorship available/i },
    { label: 'Medical coverage', test: /\bmedical\s+(insurance|coverage|benefits)?\b/i },
    { label: 'Dental', test: /\bdental\b/i },
    { label: 'Vision', test: /\bvision\b/i },
    { label: '401(k)', test: /\b401\s?\(?k\)?\b/i },
    { label: 'Remote friendly', test: /\bremote[- ]friendly\b|\bwork from home\b|\bfully remote\b/i },
    { label: 'Hybrid', test: /\bhybrid\b/i },
    { label: 'Equity / stock options', test: /\bequity\b|\bstock options\b|\bRSU\b/i },
    { label: 'Unlimited PTO', test: /\bunlimited\s+(pto|vacation)\b/i },
    { label: 'Relocation assistance', test: /\brelocation\s+(assistance|package|support)\b/i },
    { label: 'Security clearance required', test: /\bsecurity clearance\b/i },
    { label: 'Bonus eligible', test: /\bannual bonus\b|\bbonus eligible\b|\bperformance bonus\b/i }
  ];

  global.SKVKSkillsData = { SKILLS_TAXONOMY, HIGHLIGHT_RULES, cleanSkill, canonicalSkill, skillsMatch };
})(typeof window !== 'undefined' ? window : globalThis);

// One keyword contract for the extension, server and web editor.
(function(root){
 const {SKILLS_TAXONOMY}=root.SKVKSkillsData;
 const groups={
  DAX:['Data Analysis Expressions'],'Power Query':['PowerQuery'],'Semantic models':['semantic model','semantic modeling','semantic modelling'],
  'Visual Studio Code':['VS Code','VSCode'],'Microsoft Copilot':['Copilot'],'Data warehouse':['data warehouses','data warehousing'],
  JSON:[],'Data pipelines':['data pipeline'],'Source control':['version control'],'Access management':[],
  'ETL/ELT':['ETL / ELT','ETL /ELT','ETL/ ELT'],'Data transformations':['data transformation'],

  Playwright:[],Cypress:[],Appium:[],TestNG:[],JUnit:[],Pytest:[],JMeter:[],Postman:[],Cucumber:[],WebDriver:[],Maven:[],Gradle:[],SoapUI:[],LoadRunner:[],Jest:[],TestRail:[],BrowserStack:[], 'REST Assured':['RestAssured'],'API testing':[],'Regression testing':[],'Manual testing':[],'Test automation':[],'Functional testing':[],'Performance testing':[],'PowerShell':[],'Selenium WebDriver':[],
  'Azure Blob Storage':[],'Power Platform':[],'Infrastructure as Code':['IaC'],'Medallion architecture':[],'OneLake':[],'Spark SQL':['SparkSQL'],'Delta Lake':['DeltaLake'],'Microsoft Fabric':['MS Fabric'],
  'Azure DevOps':['Azure Dev Ops','Azure DevOps Services'],'GitHub Actions':['Github Action'],
  'Power BI':['PowerBI','Microsoft Power BI'],'CI/CD':['CI CD','CICD','CI-CD','CI / CD','continuous integration and continuous delivery','continuous integration and continuous deployment'],
  PySpark:['Py Spark'],'Bicep':['Azure Bicep'],Spark:['Apache Spark'],Azure:['Microsoft Azure'],
  'Azure Data Factory':['ADF'],'Azure Synapse':['Synapse Analytics'],'Azure Data Lake Storage':['ADLS','ADLS Gen2'],
  'AWS':['Amazon Web Services'],'GCP':['Google Cloud','Google Cloud Platform'],'AWS Glue':[],
  'T-SQL':['Transact SQL','Transact-SQL'],SSIS:[],Parquet:[],'SQL Server':['MSSQL','Microsoft SQL Server'],'ETL':[],ELT:[],dbt:['data build tool'],
  'Data modeling':['data modelling','data models'],'Data quality':[],'Lakehouse':[], 'Lakehouse architecture':[], 'Cloud data platforms':['cloud data platform'], 'Distributed data processing':[], 'Agile methodology':['Agile methodologies'],'Unity Catalog':[],
  'Kubernetes':['K8s'],'PostgreSQL':['Postgres'],'MongoDB':['Mongo'],'JavaScript':['JS'],'TypeScript':['TS'],
  'Node.js':['NodeJS'],'React':['ReactJS','React.js'],'Go':['Golang'],'C#':['C Sharp'],
  'Oracle HCM':['Oracle Fusion HCM','Oracle Cloud HCM'],'Workday HCM':[],SAP:[],ServiceNow:[],
  'Machine learning':['ML'],'Natural language processing':['NLP'],'LLM':['Large language models','LLMs'],
  'MLOps':['ML Ops'],'CRM':['Customer relationship management'],'REST API':['REST APIs','RESTful APIs'],
  'Azure Functions':[],'AWS Lambda':[],'Apache Flink':['Flink'],'Apache Beam':[],'Amazon S3':['AWS S3','S3'],
  'Azure Data Lake':[],'Power Apps':['PowerApps'],'Power Automate':[],'Microsoft Dynamics 365':['Dynamics 365'],
  'Oracle Fusion':[],'Oracle Payroll':[],'Oracle Recruiting Cloud':[],'Core HR':[],'Fast Formula':[],'PeopleSoft':[],
  'REST':[],'Next.js':['NextJS'],'Vue.js':['VueJS','Vue'],'Express.js':['ExpressJS'],'Tailwind CSS':['Tailwind'],
  'LangChain':[],'RAG':['retrieval augmented generation','retrieval-augmented generation'],'OpenAI':[],'LLMOps':[],
  'Figma':[],'Financial analysis':[],'Accounts payable':[],'Accounts receivable':[],'QuickBooks':[],
  'EHR':['electronic health records','electronic health record'],'EMR':['electronic medical records','electronic medical record'],
  'BLS':['basic life support'],'CPR certification':['CPR certified'],'GAAP':['generally accepted accounting principles'],
  'Accounts payable':['accounts payable processing'],'Financial modeling':['financial modelling'],
  'AutoCAD':['Autodesk AutoCAD'],'SolidWorks':['Dassault SolidWorks'],'Redshift':['Amazon Redshift'],
  'Salesforce':[],'Google Ads':[],'A/B testing':[],'Google Analytics':['GA4']
 };
 const known=new Map();
 for(const [name,aliases] of Object.entries(groups))for(const term of [name,...aliases])known.set(term.toLowerCase(),name);
 for(const {name} of SKILLS_TAXONOMY)if(!known.has(name.toLowerCase()))known.set(name.toLowerCase(),name);
 const escape=s=>s.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&').replace(/ +/g,'\\s+');
 const pattern=new RegExp('(?<![a-z0-9])('+[...known.keys()].sort((a,b)=>b.length-a.length).map(escape).join('|')+')(?![a-z0-9])','gi');
 const generic=/^(data engineering|data pipelines|programming languages|compliance|communication skills|consulting|leadership|cross-functional collaboration|enterprise software|big data|data science)$/i;
 // scan() keeps the surface form as written (e.g. "JS") so callers can tell an exact term from an alias.
 function scan(text){
  const found=new Map();
  for(const m of String(text||'').normalize('NFKC').replace(/[‐‑–]/g,'-').matchAll(pattern)){
   const term=m[0], name=known.get(term.toLowerCase().replace(/\s+/g,' '));
   if(!name||/degree$/i.test(name))continue;
   if(/^(?:rest|go|swift|notion|zoom|slack|excel|react|sketch|spark|rag|lean|access|ts|js|sem|sap|ml|bi|dei|r)$/i.test(term)&&term===term.toLowerCase()&&m.input.split(/\s+/).length>3)continue;
   if(/^(?:excel|react|go|rest|swift|notion|spark)$/i.test(term)&&/^(?: at | in this | to | of | with confidence| changes| delivery| above | beyond | the )/i.test(m.input.slice(m.index+term.length)))continue;
   if(/^\s+(?:experience\s+)?(?:is\s+)?(?:not (?:needed|required|necessary)|no longer used)/i.test(m.input.slice(m.index+term.length)))continue;
   if(/^r$/i.test(term)&& (term!=='R'||m.input[m.index+1]==='&'))continue;
   if(/^go$/i.test(term)&& (term!=='Go'||/^(?: to| above| beyond| the)/i.test(m.input.slice(m.index+2))))continue;
   if(/(?:\bno experience (?:with|in)|\bwithout experience (?:in|with)|\bnever used|\bunfamiliar with)\s*$/i.test(m.input.slice(Math.max(0,m.index-32),m.index)))continue;
   if(!found.has(name))found.set(name,term.replace(/\s+/g,' '));
  }
  return found;
 }
 function detect(text){return [...scan(text).keys()]}
 function forms(text){return Object.fromEntries(scan(text))}
 // A founding date, product history or benefit milestone is not a candidate minimum.
 function experienceMinimum(lines){
  const candidates=[];
  for(const line of lines){
   if(/^(?:preferred|desired|optional|recommended)|\b(?:preferred|nice to have|a plus|not required|years? old|years? of age|years? of service)\b/i.test(line))continue;
   for(const m of line.matchAll(/\b(\d{1,2}(?:\.\d+)?)\s*\+?(?:\s*(?:[-–—]|to)\s*\d+)?\s*(?:years?|yrs?)\b/gi)){
    const before=line.slice(0,m.index),after=line.slice(m.index+m[0].length);
    if(/\b(?:we|our|company|firm|founded|established|business|industry leader|history|team has|combined|up to|past|last)\b/i.test(before)||/^\s*(?:ago|in business|of combined|of history|of innovation|of serving|of helping)/i.test(after))continue;
    const explicit=/\b(?:minimum|at least|must have|require[ds]?|candidate|you have|experience)\b/i.test(before);
    const experience=/^.{0,72}\b(?:experience|exp\b|working|building|developing|designing|managing|engineering|programming|using)\b/i.test(after);
    if(!explicit&&!experience&&!/^\s*(?:of|with|in|as)\s+/i.test(after))continue;
    if(!explicit&&!experience&&!detect(after).length)continue;
    const broad=/^\s*(?:of\s+)?(?:(?:relevant|professional|overall|total|work)\s+)*experience\b/i.test(after);
    candidates.push({years:+m[1],quote:line,rank:(explicit?2:0)+(broad?2:0)+(experience?1:0)});
    break;
   }
  }
  return candidates.sort((a,b)=>b.rank-a.rank||b.years-a.years)[0]||null;
 }
 function analyze(text){
  const highlights=[],qualificationPhrases=[],relevant=[],other=[];
  let section='';
  const rows=String(text||'').split(/\r?\n|[•▪●]|(?<=[.!?])\s+(?=[A-Z0-9])/).map(s=>s.replace(/^\s*(?:[-*]|\d+[.)])?\s*/,'').trim()).filter(Boolean);
  for(let row of rows){
   if(/^(?:our (?:company|firm|team)|we (?:have|are|bring)|for (?:more than |over )?\d+\+? years|(?:with |for )?(?:over |more than )?\d+\+? years (?:in business|of (?:combined|industry leadership|innovation|history|serving|helping)))\b/i.test(row)&&/\byears?\b/i.test(row))continue;
   if(/^(?:company history|company overview|about (?:us|our (?:company|team))|our story|who we are)\s*:?$/i.test(row)){section='company';continue}
   const h=row.match(/^((?:(?:minimum|required|recommended|preferred|basic|desired|technical|key|essential|additional|core)\s+){0,2}(?:skills|qualifications|requirements|responsibilities|benefits|experience|competencies)|recommended|what we(?:'|’)re looking for|what you(?:'|’)ll need|what you bring|what we offer|perks|compensation and benefits|what you will do|job duties|job responsibilities|job description|who you are|nice to have|must have|about us|about the role|apply for this job|what you(?:'|’)ll do)\s*(?::\s*|$)/i);
   if(h&&!/^(?:minimum )?experience\s*:\s*\d/i.test(row)){section=h[1];row=row.slice(h[0].length).trim();if(!row)continue}
   if(/apply for this job/i.test(section)||/^(?:similar jobs|related jobs|create a job alert|submit application|apply now|first name\s*\*|voluntary self.identification)\s*[:*]?$/i.test(row))break;
   row=row.replace(/^[·–—\-\s]+/,'').replace(/\s+/g,' ').trim();
   if(!row||/^grow your career|^the ideal candidate combines|^join .{1,80}(?:global leader|industry leader)|^#|^apply now|^submit |^upload |^privacy|^voluntary|^self.identification|^how did you hear|^are you |^will you |^do you /i.test(row))continue;
   if(/equal (?:employment )?opportunit|\bEEO\b/i.test(row)){
    if(!highlights.some(t=>/equal (?:employment )?opportunit/i.test(t)))highlights.push('Equal Employment Opportunity employer.');
    section='legal'; continue;
   }
   if(/discriminat|protected (?:class|category|status)|all employment is decided|race,? colou?r|affirmative action|reasonable accommodation|genetic information|sexual orientation|veteran status|background check consent|applicant privacy/i.test(row))continue;
   if(/^(?:how to apply|application process|our hiring process|privacy notice|about our company|diversity and inclusion|join our talent community|apply for this position)\b/i.test(row)){section='legal';continue}
   if(/^(?:about (?!the role|the job|the position)|company (?:profile|overview)|who we are|our company|why join us)/i.test(row)){section='company';continue}
   if(/^(?:base salary is (?:only |just )?one|the (?:actual|final) (?:pay|salary)|salary (?:is|will be) (?:based|determined))|(?:is not required|no prior experience necessary)/i.test(row))continue;
   if(/^(?:job title|department|employment type|job type|company|location|job id|req id|posted|apply|contact us|share job|sign in)\b/i.test(row)||/^(?:full.time|part.time|contract|permanent|internship)$/i.test(row))continue;
   if(section==='company'||section==='legal'&&!/sponsorship|visa|work authori[sz]ation/i.test(row))continue;
   const benefit=/(?:medical|vision|life|health|dental|disability) insurance|health and welfare|401\s*\(?k|paid (?:holidays|leave|time off)|vacation leave|profit.sharing|tuition reimbursement/i.test(row);
   if(benefit&&!/experience (?:with|in)|insurance licen/i.test(row)){
    for(const part of row.split(/:\s*(?=medical)|,\s*(?=401|minimum accrual|twelve paid holidays|and opportunities)/i))
     if(part.length<260&&!/^and opportunities/i.test(part))highlights.push(part);
    continue;
   }
   if(/hybrid (?:cloud|architecture|infrastructure|system)|remote (?:access|support|control|desktop|sensing)/i.test(row)&&!/experience|proficien|knowledge|expertise/i.test(row))continue;
   const perk=/sponsor(?:ship)?|work authori[sz]ation|visa\b|clearance|relocat|\bremote\b|\bhybrid\b|on[- ]site|401\s*\(?k|health insurance|paid time off|salary|compensation|\$\s?\d|^travel\b/i.test(row);
   const explicit=/qualifications|requirements|skills|experience|competenc|recommended|looking for|need|bring|who you are|nice to have|must have/i.test(section);
   const signal=/^experience(?: required)?\s*[:–-]|\d+ months? of experience|\d+\+?\s*(?:years?|yrs?)|degree\b|proficien|experience (?:in|with)|must have|knowledge of|familiarity with|ability to|expertise in|certification|track record|licensed|bachelor|master['’]s|ph\.?d\b/i.test(row);
   const qual=!/^(?:this (?:hands.on )?(?:role|position)|you will|we (?:are|offer|provide)|our |the role|about |why |benefits|duties)/i.test(row)&&!/^travel\b/i.test(row)&&
     (explicit||signal)&&(!perk||signal)&&!(/^(?:design|build|maintain|develop|collaborate|manage|lead|work closely|create|implement|partner with)\s/i.test(row)&&!signal);
   if(perk&&!qual){
    if(!/^travel required[:.]?$/i.test(row)&&row.length<260)highlights.push(row);
   }
   if(/benefits|perks|what we offer|about us|legal|company/i.test(section)||perk&&!qual)continue;
   if(qual&&row.length>2&&!/^(?:apply|submit|join our|you will|responsibilities|about the|we are|benefits|please |job description|work environment|salary range)\b/i.test(row)){
    const concise=row;
    qualificationPhrases.push((/recommended|preferred|nice to have|desired/i.test(section)||/\b(?:preferred|nice to have|a plus|desirable)\b/i.test(row)?'Preferred · ':'')+(concise.length>210?concise.slice(0,205).replace(/\s+\S*$/,'')+'…':concise));
   }
   (qual?relevant:other).push(row);
  }
  const jobSources=Object.create(null);
  const collect=rows=>{for(const row of rows)for(const name of detect(row))jobSources[name]??=row};
  collect(relevant);
  // Skills also appear inside responsibility lines ("Use SQL and Python to…"),
  // so those rows always contribute. Qualification rows still set the tiers.
  collect(other.filter(row=>/using|\buse[ds]?\b|build|develop|implement|maintain|operate|deploy|work with|testing|design|tools|technologies|stack|manage|write|programming|analy[sz]e|support|create|lead/i.test(row)||row.split(/\s+/).length<=10&&!/[.!?]$/.test(row)));
  const all=Object.keys(jobSources);
  const specific=all.filter(n=>!generic.test(n));
  const skillsFound=specific.length?specific:all;
  const themes=all.filter(t=>!skillsFound.includes(t));
  const importance=Object.create(null);
  for(const q of qualificationPhrases){
   const examples=q.search(/\b(?:e\.g\.|such as|for example|one of|any of)\s*[:,]?/i);
   for(const name of detect(q)){
    const optional=examples>=0&&detect(q.slice(examples)).includes(name);
    const weight=/^Preferred/.test(q)||optional?0.5:2;
    importance[name]=Math.max(importance[name]||0,weight);
   }
  }
  // Key highlights: distinctive responsibility lines first — what you would
  // actually do and the tools you would do it with — then the notable
  // conditions and perks, so the panel never shows an empty highlights list
  // just because a posting lists no benefits.
  const roleRows=other.filter(row=>row.length<220&&!/\?\s*$/.test(row)&&detect(row).length&&!/^(?:we (?:are|seek|offer|provide)|join our|about|our |why )/i.test(row)).slice(0,3);
  const mergedHighlights=[...new Set([...roleRows,...highlights])].slice(0,5);
  const mandatory=qualificationPhrases.filter(q=>!/^Preferred/i.test(q));
  const extraYears=mandatory.map(q=>{
   const hit=q.match(/\b(?:experience(?: required)?|minimum experience|experience level|years of experience)\s*[:–-]\s*(\d{1,2})\s*(?:\+|[-–]\s*\d+)?\s*(?:yrs?|years?)?\b/i);
   const months=q.match(/\b(\d+)\s+months? of experience\b/i);
   return hit||months?{years:hit?+hit[1]:+months[1]/12,quote:q}:null;
  }).find(Boolean);
  return {mandatory,minimum:experienceMinimum(qualificationPhrases)||extraYears||null,importance,jobSources,skillsFound,themes,highlights:mergedHighlights,qualificationPhrases:[...new Set(qualificationPhrases)].sort((a,b)=>Number(/^Preferred/.test(a))-Number(/^Preferred/.test(b))||Number(/\d+\+? years/i.test(b))-Number(/\d+\+? years/i.test(a))).slice(0,10)};
 }
 function sources(r={}){
  const lines=[];
  function add(label,...parts){for(const v of parts)if(v)for(const line of String(v).split('\n'))lines.push([label,line])}
  add('Skills',...(r.skills||[]),...(r.skillGroups||[]).flatMap(g=>g.items||[]));add('Summary',r.summary);
  for(const e of r.experience||[])add(e.company||'Work experience',e.role,e.description);
  for(const p of r.projects||[])add('Projects',p.name,p.description);
  for(const c of r.certifications||[])add('Certifications',c.name||c,c.issuer);
  for(const e of r.education||[])add('Education',e.degree,e.field,e.description);
  for(const p of r.publications||[])add('Publications',p.title);
  add('Achievements',...(r.achievements||[]));add('Languages',...(r.languages||[]));
  return lines;
 }
 // Directional evidence: the more specific term supports the broader requirement only.
 function supports(line,key){
  const terms=detect(line);
  if(terms.includes(key))return true;
  if(key==='ETL'||key==='ELT')return terms.includes('ETL/ELT');
  if(key==='ETL/ELT')return terms.includes('ETL')&&terms.includes('ELT');
  if(/\b(?:no|without|unfamiliar with|never used)\b/i.test(line))return false;
  if(key==='Data pipelines')return /\b(?:ETL(?:\/ELT)?|ELT|Azure Data Factory|Fabric|ingestion|data processing)\s+pipelines?\b/i.test(line);
  if(key==='Data transformations')return /\b(?:SQL|PySpark|ETL|Spark|dbt) transformations?\b|\btransform(?:ed|ing) (?:\w+ ){0,2}data\b/i.test(line);
  if(key==='Data governance')return /\bUnity Catalog\b/i.test(line)&&/access management|row.level security|access controls/i.test(line);
  if(key==='Source control')return /\b(?:Git|Subversion|SVN|Mercurial)\b/i.test(line);
  if(key==='Lakehouse')return terms.includes('Lakehouse architecture');
  if(key==='Azure Data Lake')return terms.includes('Azure Data Lake Storage');
  if(key==='Microsoft Fabric')return /\bFabric (?:Lakehouse|semantic models?|pipelines?)\b/i.test(line);
  if(key==='Data modeling')return /\b(?:dimensional|relational|logical|physical|fact[ /-]+dimension)\s+(?:data\s+)?modell?ing\b/i.test(line)&&!/\b(?:no|without)\b/i.test(line);
  if(key==='SQL'||key==='Spark')return terms.includes('Spark SQL');
  if(key==='Azure')return terms.some(x=>/^Azure /.test(x));
  if(key==='AWS')return terms.some(x=>/^AWS /.test(x));
  return false;
 }
 function compare(r,text){
  const info=analyze(text), evidence=Object.create(null);
  for(const [label,line] of sources(r||{}))for(const name of detect(line))if(!evidence[name])evidence[name]={label,line};
  const work=sources(r||{});
  for(const k of info.skillsFound){
   const hit=work.find(([,line])=>supports(line,k));
   if(hit&&!evidence[k])evidence[k]={label:hit[0],line:hit[1],related:true};
  }
  const matched=info.skillsFound.filter(k=>evidence[k]),missing=info.skillsFound.filter(k=>!evidence[k]);
  return {...info,evidence,matched,missing,score:info.skillsFound.length?Math.round(100*matched.length/info.skillsFound.length):0};
 }
 root.computeATSScore=compare;
 root.SKVKMatch={supports,detect,forms,analyze,compare,sources};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.SKVKMatch;
})(globalThis);

// Shared scoring contract for the job panel, Studio and Express.
(function(M){
 const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
 const literal=(text,k)=>new RegExp('(?<![\\p{L}\\d])'+k.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\d+#])','iu').test(text);
 // Build the shortlist before looking at any resume. A different candidate must
 // never change which requirements count or their order.
 function postingRows(text){
  let section='';
  const rows=[];
  // Workday and JSON-LD can flatten headings and their first list item.
  const separated=String(text||'').replace(/(?:^|\s+)((?:(?:Minimum|Basic|Preferred|Required|Technical|Key|Core|Essential)\s+){1,2}(?:Qualifications|Requirements|Responsibilities|Skills)|Why Join Us|Position Overview|What We Offer|About Us|Job Description)\s*:?\s+(?=[A-Z0-9•])/gm,'\n$1\n');
  for(let row of separated.split(/\n|[•▪●]|(?<=[.!?])\s+(?=[A-Z0-9])/)){
   row=row.replace(/^\s*[-*#]+\s*/,'').replace(/\s+/g,' ').trim();
   if(/^(?:apply for this job|similar jobs|related jobs|recommended jobs|submit application|application questions|voluntary self.identification|first name\s*\*)/i.test(row))break;
   const h=row.match(/^((?:(?:key|required|technical|minimum|basic|essential|preferred|desired|core|additional|recommended|job|primary)\s+){0,2}(?:skills|requirements|qualifications|responsibilities|competencies|duties|benefits|experience)|about us|about the company|company overview|who we are|about the role|position overview|job description|who you are|what we are looking for|why join us|what you bring|what you.ll need|what you.ll do|what we offer|must have|nice to have|perks)(?:\s*:\s*|$)/i);
   if(h&&!/^experience\s*:\s*\d/i.test(row)){section=h[1];row=row.slice(h[0].length).trim()}
   if(!row||/^(?:about us|about the company|who we are|company overview)$/i.test(section))continue;
   if(/\bequal (?:employment )?opportunity employer\b/i.test(row)&&!/@/.test(row)){
    rows.push({text:row,section:'Employment policy',required:false,optional:false});continue;
   }
   if(/^(?:join |we empower |grow your career|the ideal candidate combines|our company|we are seeking|we are a |apply now|privacy|voluntary|do you |will you |are you )|about us\b|global leader in|century of|protected status|discriminat|equal (?:employment )?opportunit|accommodation|^#|@|\?$/i.test(row))continue;
   const optional=/preferred|desired|nice to have|recommended|optional|a plus/i.test(section+' '+row);
   const required=!optional&&(/skills|requirements|qualifications|must have|competencies|you.ll need|you bring/i.test(section)||/\b(?:must have|required|proficiency in|hands.on experience|expertise in|experience (?:with|in))\b/i.test(row));
   rows.push({text:row,section,required,optional});
  }
  return rows;
 }
 function shortlist(j,base){
  const pool=new Map(),rows=postingRows(j.description);
  const extra=(Array.isArray(j.extra)?j.extra:[]).slice(0,32).filter(k=>typeof k==='string'&&k.length<=55&&k.length>=2&&k.split(/\s+/).length<=5&&!M.detect(k).length&&
   !/^(?:AI|BI|IT|development|reporting|data|data analytics|data engineering|business intelligence|testing|analytics|cloud|finance|claims|marketing|operations|sales|reinsurance|underwriting|insurance|security|communication|problem.solving|leadership|teamwork|constructor|prototype|__proto__)$/i.test(k));
  for(const {text,section,required,optional} of rows){
   if(/benefits|perks|why join us|employment policy|what we offer/i.test(section)||/^(?:company|location|salary|employment type|job type|job id|department|compensation)\s*:/i.test(text))continue;
   if(/(?:support analytics across|business (?:functions|partners)|business teams across|degree in |years? of experience in .*related (?:areas|fields)|(?:health|dental|life) insurance\b)/i.test(text)&&!/\b(?:license|certified|programming|using|proficiency|expertise)\b/i.test(text))continue;
   const role=/responsibilities|duties|what you.ll do|position overview/i.test(section)||/^(?:build|create|develop|design|use|maintain|implement|integrate|manage|operate|deploy|support|apply|work with)\b/i.test(text);
   const tokens=M.detect(text);
   const unknown=extra.filter(k=>literal(text,k)&&!/\b(?:business|insurance|financial services|structured data|semi.structured|stakeholders|problem.solving|development tools|technical concepts|technology|solutions|related areas)\b/i.test(k)&&!/\b(?:not required|unnecessary|no experience (?:with|in))\b/i.test(text)&&
    (required||role||optional)&&(/^[A-Z\d][\w+#.-]*$/.test(k)||/\b(?:with|using|in|of|tools|technologies|skills)\b/i.test(text)));
   for(const k of new Set([...tokens,...unknown])){
    if(!required&&!role&&!optional&&!base.skillsFound.includes(k))continue;
    if(base.themes.includes(k)&&k!=='Data pipelines')continue;
    if(k==='Cloud data platforms'&&/comparable|or similar/i.test(text))continue;
    if(/^(?:communication skills|data engineering|leadership|cross.functional collaboration|programming languages|business intelligence|enterprise software|big data|data science|data analysis|data analytics)$/i.test(k)&&tokens.length>1)continue;
    if(/^(?:underwriting|claims|sales|finance|operations|reinsurance)$/i.test(k)&&/such as|particularly|business functions|across/i.test(text))continue;
    const examples=text.split(/\b(?:such as|for example|e\.g\.|comparable|one of|any of)\s+/i);
    const example=examples.length>1&&(M.detect(examples.slice(1).join(' ')).includes(k)||literal(examples.slice(1).join(' '),k));
    const level=optional?1:example?2:required?4:role?3:2;
    const key=norm(k),prev=pool.get(key);
    if(!prev)pool.set(key,{k,level,text,count:1,order:pool.size,known:tokens.includes(k)});
    else if(level>prev.level)Object.assign(prev,{level,text,count:1});
    else if(level===prev.level)prev.count++;
   }
  }
  // Prefer explicit requirements, then repeated duties. Only use secondary
  // material to fill sparse postings. Keep less central terms available for review.
  if(pool.has('etl/elt')){pool.delete('etl');pool.delete('elt')}
  if(pool.has('lakehouse architecture'))pool.delete('lakehouse');
  if(pool.has('azure data lake storage'))pool.delete('azure data lake');
  const all=[...pool.values()];
  const strong=all.filter(x=>x.level>=3&&x.known);
  const weight=x=>x.level*10+Math.min(x.count,4)*2+(x.known?3:0);
  const ranked=all.sort((a,b)=>weight(b)-weight(a)||a.order-b.order);
  const primary=ranked.filter(x=>strong.length<8||x.level>=3).slice(0,20);
  return {primary,other:ranked.filter(x=>!primary.includes(x))};
 }
 function compareJob(r,j){
  const a=M.analyze(j.description);
  let {primary,other}=shortlist(j,a);
  if(Array.isArray(j.aiSkills)){
   // The panel, Studio and API share one verified selection, including an empty list.
   const rows=postingRows(j.description);
   primary=[];other=[];
   for(const term of j.aiSkills.slice(0,20)){
    if(typeof term!=='string'||term.length<2||term.length>60||/^(?:constructor|__proto__|prototype)$/i.test(term))continue;
    const row=rows.find(r=>literal(r.text,term)&&!/benefits|perks/i.test(r.section)&&!/\b(?:not required|unnecessary|no experience (?:with|in))\b/i.test(r.text));
    if(!row)continue;
    const names=M.detect(term);
    const known=names.length===1&&norm(M.forms(term)[names[0]])===norm(term);
    const k=known?names[0]:term;
    if(primary.some(x=>norm(x.k)===norm(k)))continue;
    primary.push({k,known,text:row.text,level:row.optional?1:row.required?4:3});
   }
   if(primary.some(x=>x.k==='ETL/ELT'))primary=primary.filter(x=>!['ETL','ELT'].includes(x.k));
  }
  const sources=M.sources(r||{}).map(([label,line])=>[label,line,M.detect(line)]),evidence=Object.create(null);
  a.skillsFound=primary.map(x=>x.k);
  a.otherSkills=other.map(x=>x.k);
  a.evidence=evidence;
  for(const {k,text,known,level} of [...primary,...other]){
   a.jobSources[k]=text;
   a.importance[k]=level===4?2:level<3?.5:1;
   const exact=sources.find(([,l,terms])=>known?terms.includes(k):literal(l,k)&&!/\b(?:no|without|never|unfamiliar)\b/i.test(l));
   const hit=exact||(known&&sources.find(([,l])=>M.supports(l,k)));
   if(hit)evidence[k]={label:hit[0],line:hit[1],related:!exact};
  }
  a.matched=a.skillsFound.filter(k=>evidence[k]);
  a.missing=a.skillsFound.filter(k=>!evidence[k]);
  a.score=Math.round(100*a.matched.length/(a.skillsFound.length||1));
  return a;
 }
 function duration(roles,now=new Date()){
  const month=v=>{
   const t=String(v||'').trim();
   const m=t.match(/^(\d{4})(?:[-/](\d{1,2})(?:-\d{1,2})?)?$/);
   const us=t.match(/^(\d{1,2})\/(\d{4})$/);
   if(m||us){
    const n=Number(m?m[2]||1:us[1]);
    return n>=1&&n<=12?Number(m?m[1]:us[2])*12+n-1:NaN;
   }
   if(!/\d{4}/.test(t))return NaN;
   const d=new Date(Date.parse(t+' UTC'));return d.getUTCFullYear()*12+d.getUTCMonth();
  };
  const end=now.getUTCFullYear()*12+now.getUTCMonth(),months=new Set();
  for(const e of roles){
   const start=month(e.startDate),stop=e.current||/present|current|now/i.test(e.endDate)?end:month(e.endDate)+(/^\d{4}$/.test(e.endDate)?12:1);
   if(start>=1900*12)for(let i=start;i<Math.min(stop,end);i++)months.add(i);
  }
  return months.size?Math.round(months.size*10/12)/10:null;
 }
 const degree=t=>[/high school/i,/associate/i,/bachelor|\bb\.?\s?(?:tech|sc|s|a|e)\b/i,/master|\bm\.?\s?(?:tech|sc|s|a|ba)\b/i,/doctorate|ph\.?d/i].findLastIndex(re=>re.test(t));
 function assess(r,j){
  const a=compareJob(r,j),roles=r.experience||[],p=r.personal||{},rows=[];
  const add=(label,value,weight,detail)=>rows.push({label,value,weight,detail});
  const current=r.targetTitle?.trim()||roles[0]?.role,target=j.title,years=duration(roles);
  const pair=(x,y)=>'Resume • '+(x||'No evidence')+'\nJob • '+(y||'Unspecified');
  const roleName=t=>norm(t).replace(/\bsr\b\.?/g,'senior').replace(/\bjr\b\.?/g,'junior');
  const tokens=roleName(target).split(/\W+/).filter(Boolean);
  add('Job title',tokens.length?tokens.filter(k=>roleName(current).split(/\W+/).includes(k)).length/tokens.length:null,12,pair(current,target)+(r.targetTitle?'\nTarget headline • Latest position '+(roles[0]?.role||'Unspecified'):''));
  add('Experience',a.minimum?.years>0?Math.min(1,(years||0)/a.minimum.years):null,14,pair(years?years+' years across dated roles':'Dates incomplete',a.minimum?.quote)+'\nOverlapping months count once. Verify relevance to the role.');
  const edu=(r.education||[]).map(e=>[e.degree,e.field].filter(Boolean).join(' ')).join(', ');
  const req=a.mandatory.find(q=>degree(q)>=0&&!/not required|no degree/i.test(q));
  add('Education',req?Number(degree(edu)>=degree(req)):null,8,pair(edu,req)+'\nDegree level only. Check field and equivalents.');
  const sum=keys=>keys.reduce((s,k)=>s+(a.importance[k]||1),0);
  add('Hard skills',a.skillsFound.length?sum(a.matched)/sum(a.skillsFound):null,32,a.matched.length+' of '+a.skillsFound.length+' skills • '+a.score+'% coverage. Required terms have more weight in the meter.');
  const lines=roles.map(e=>e.description||'');
  const covers=(s,k)=>M.supports(s,k)||(!M.detect(k).length&&literal(s,k));
  const top=(r.skills||[]).slice(0,6).join(', ');
  const lead=lines.flatMap(l=>l.split('\n').filter(Boolean).slice(0,2)).join('\n');
  const featured=[r.summary||'',top,lead].map(text=>a.matched.filter(k=>covers(text,k)));
  const best=a.skillsFound.slice().sort((x,y)=>(a.importance[y]||1)-(a.importance[x]||1));
  const focus=[Math.min(1,sum(featured[0])/sum(best.slice(0,4)))];
  // Discount a buried mention relative to the same evidence at the top.
  const prominence=(keys,lines)=>keys.reduce((n,k)=>{
   const index=lines.findIndex(l=>covers(l,k));
   return n+(a.importance[k]||1)*(index<0?0:1-index*.1);
  },0)/sum(a.skillsFound);
  focus[1]=Math.min(1,prominence(featured[1],(r.skills||[]).slice(0,6))*sum(best)/sum(best.slice(0,6)));
  focus[2]=prominence(featured[2],[0,1].map(i=>lines.map(l=>l.split('\n').filter(Boolean)[i]).join('\n')));

  add('Relevant evidence',a.skillsFound.length?focus[0]*.3+focus[1]*.25+focus[2]*.45:null,10,
    'Job skills in summary · '+featured[0].length+'\nFirst six listed skills · '+featured[1].length+'\nOpening two bullets per role · '+featured[2].length+'\nEarlier matches count more. Summary 30%, skills 25%, work examples 45%.');
  const demonstrates=(line,k)=>line.split('\n').some(b=>!(/^\s*(?:skills|technologies|environment|tech stack|tools)\s*:/i.test(b))&&covers(b,k));
  const weak=a.matched.filter(k=>!lines.some(s=>demonstrates(s,k)));
  const older=a.matched.filter(k=>!weak.includes(k)&&!demonstrates(lines[0]||'',k));
  add('Credibility',a.matched.length?1-weak.length/a.matched.length:null,8,(a.matched.length-weak.length)+' of '+a.matched.length+' matched skills supported in work experience.\n'+(weak.length?'No work bullet for '+weak.join(', ')+'. Add an example only if accurate.':'No unsupported matches detected.')+(older.length?'\nOnly in earlier entries • '+older.join(', '):''));
  add('Contact information',[p.name,p.email,p.phone].filter(Boolean).length/3,4,[p.name||'Add name',p.email||'Add email',p.phone||'Add phone'].join('\n'));
  const city=norm(p.location).split(',')[0].trim();
  add('Location',city&&j.location&&!/remote/i.test(j.workMode+' '+j.location)?Number(!!city&&j.location.split(' / ').some(s=>norm(s).split(',')[0]===city)):null,4,pair(p.location,j.location)+'\nConfirm onsite or remote eligibility.');
  const words=[...M.sources({...r,skillGroups:[]}).map(x=>x[1]),...Object.values(p),...roles.flatMap(e=>[e.company,e.startDate,e.endDate]),...(r.education||[]).map(e=>e.school)].filter(Boolean).join(' ').match(/\S+/g)?.length||0;
  add('Formatting',[!!r.summary,!!lines.length,lines.every(l=>l.split('\n').every(s=>s.length<=280))].filter(Boolean).length/3,3,'Check summary, experience and bullets over 280 characters.');
  add('Word count',words>=350&&words<=(roles.length>=3?1200:600)?1:0.5,2,'About '+words+' words • 350–600 per page is a guideline. Longer histories can span two pages.');
  const results=lines.flatMap(l=>l.split('\n')).filter(s=>/[$₹€£]\d|\d[\d,.]*\s*(?:%|x\b|users|hours|minutes|customers|requests|records|teams|projects|ms\b|million|TB\b)/i.test(s));
  add('Measurable results',Math.min(1,results.length/3),3,results.length+' quantified bullets. '+(results[0]||'Include verified impact, such as time saved.'));
  const active=rows.filter(x=>x.value!=null);
  return {...a,rows,weak,total:!a.skillsFound.length&&!req&&!a.minimum?null:Math.round(1000*active.reduce((s,x)=>s+x.weight*x.value,0)/active.reduce((s,x)=>s+x.weight,0))/10};
 }
 Object.assign(M,{assess,compareJob,duration,postingRows});
})(globalThis.SKVKMatch);
