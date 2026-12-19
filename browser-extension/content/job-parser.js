// SKVK Assistant — job posting parser
// Extracts title / company / location / employment type / salary / description
// from the current page, then mines the description for skills, qualification
// bullets, and benefit/sponsorship highlights.

(function (global) {


  function stripHtml(html) {
    const div = document.createElement('template');
    div.innerHTML = html;const fragment=div.content;

    // .textContent concatenates all text nodes with NO separator at element
    // boundaries — e.g. "<li>Python</li><li>JavaScript</li>" becomes
    // "PythonJavaScript" with nothing between them. That silently breaks two
    // things downstream: (1) skill detection, since the word-boundary regex
    // then sees "PythonJavaScript" as one unrecognizable token instead of
    // two known skills, and (2) qualification-line splitting, which relies
    // on each bullet/paragraph landing on its own line. Force a line break
    // at every block-level boundary before reading textContent so structure
    // survives the conversion to plain text.
    fragment.querySelectorAll('script, style').forEach((el) => el.remove());
    fragment.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    fragment.querySelectorAll('li, p, div, tr, h1, h2, h3, h4, h5, h6').forEach((el) => {
      el.insertAdjacentText('afterend', '\n');
    });

    return (fragment.textContent || '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function textOf(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  // ── Known ATS / job-board container selectors ───────────────────────────
  // Ordered lists of selectors that point directly at the real description
  // or company name on the most common job boards / applicant-tracking
  // systems. Tried before any generic heuristic — a direct hit here means
  // we never risk grabbing a "Similar jobs" rail, nav menu, or footer
  // instead of the actual posting. Harmless on sites that don't match any
  // of them (querySelector just returns null and we fall through).
  const DESCRIPTION_SELECTORS = [
    '[data-automation-id="jobPostingDescription"]','#jobDescriptionText','#job-details','.jobs-description-content__text','.jobs-description__content',
    '[data-test="jobDescriptionContent"]','[data-testid="jobDescriptionText"]','[data-test="job-description"]',
    '.styles_JDC__dang-inner-html__h0K4t','.job-desc','.jd-description','.job-description-content','.job-detail-description',
    '.job-description-body','.jobPostingDescription','.ats-description','.job-ad-description','.posting-description',
    '[data-qa="job-description-text"]','.job-details-description','.job-detail__description','[id="jobDescription"]',
    '[data-ui="job-description"]','[data-testid="jobDescription"]','[data-testid="description"]','.ashby-job-posting-brief-description',

    '[itemprop="description"]', '[data-testid="job-description"]', '#content .job-post-content', '.job-post-content',
    '[data-automation-id="jobPostingDescription"]', // Workday
    '#jobDescriptionText',                            // Indeed
    '.jobs-description__content',                     // LinkedIn
    '.jobs-box__html-content',                         // LinkedIn (alt layout)
    '#job-details',                                    // LinkedIn (alt layout)
    '.job__description',                               // Greenhouse
    '#job-post-description',                           // Greenhouse (alt)
    '.posting-requirements',                           // Lever
    '[data-qa="job-description"]',                     // Lever (alt)
    '.job_description',                                // ZipRecruiter
    '#job-description',                                // generic / ZipRecruiter (alt)
    '.job-sections',                                    // SmartRecruiters
    '#st-jobDescription',                               // SmartRecruiters (alt)
    '#iCIMS_JobContent',                                // iCIMS
    '.iCIMS_JobContent',
    '.jobdescription',                                  // Taleo
    '[class*="jobDescription" i]',
    '[class*="job-description" i]',
    '[id*="job-description" i]',
    '[class*="posting-description" i]'
  ];

  const LOCATION_SELECTORS = ['[data-test="location"]','[data-qa="job-location"]','.job-header__location','.jobLocation','.topcard__flavor--bullet','[data-testid="jobLocationText"]','.job-details-jobs-unified-top-card__primary-description-container .tvm__text:first-child',
    '[data-testid="inlineHeader-companyLocation"]',    // Indeed

    '.jobs-unified-top-card__bullet',                    // LinkedIn
    '.job-details-jobs-unified-top-card__bullet',        // LinkedIn (alt layout)
    '[data-automation-id="locations"]',                  // Workday
    '.job-location', '.job__location',                   // Greenhouse / SmartRecruiters
    '[itemprop="jobLocation"]', '[data-testid="job-location"]', '.app-title + .location',
    '.posting-categories .location',                     // Lever (alt)
    '.iCIMS_JobHeaderLocationText',                       // iCIMS
    '[class*="jobLocation" i]', '[class*="job-location" i]'
  ];

  // Country names commonly seen after a city/region in "City, Country"
  // formatted locations. Used only as a fallback location regex — kept to
  // an explicit list (rather than any capitalized word after a comma) so it
  // doesn't false-positive on things like "Python, Java" in a skills list.
  const COUNTRY_NAMES = [
    'United States', 'United Kingdom', 'Canada', 'Australia', 'India', 'Germany', 'France',
    'Ireland', 'Singapore', 'Netherlands', 'Spain', 'Italy', 'Japan', 'China', 'Brazil',
    'Mexico', 'Poland', 'Sweden', 'Switzerland', 'Israel', 'UAE', 'New Zealand', 'Philippines'
  ];

  const COMPANY_SELECTORS = ['[data-test="employerName"]','[data-ui="company-name"]','.companyName','.company-link','.job-header__company','.job-details-jobs-unified-top-card__company-name a','[data-automation-id="companyName"]','.topcard__org-name-link','.job-company',
    '[itemprop="hiringOrganization"]',
    '.jobs-unified-top-card__company-name',           // LinkedIn
    '.job-details-jobs-unified-top-card__company-name', // LinkedIn (alt layout)
    '[data-testid="inlineHeader-companyName"]',        // Indeed
    '.jobsearch-InlineCompanyRating div a',             // Indeed (alt)
    '.company-name',                                    // Greenhouse et al.
    '[class*="companyName" i]',
    '[class*="company-name" i]',
    '[data-testid="company-name"]'
  ];

  // Common words that end up right after "at" in job-page prose without
  // being a company name at all — "experience at least 3 years", "work at
  // any of our offices", "starts at present". Without this list the old
  // loose "at\s+([A-Z]...)" scan over page body text produced confident-
  // looking but wrong company names constantly.
  const COMPANY_STOPWORDS = new Set([
    'least', 'any', 'all', 'this', 'that', 'our', 'the', 'once', 'first',
    'no', 'present', 'a', 'scale', 'an', 'time', 'work', 'least once'
  ]);

  const exclude='#skvk-assistant-host,input,textarea,select,button,[contenteditable=true],.job-card-list,.job-card,[data-testid="job-list"],.similarJobs,[class*="relatedJobs" i],.jobs-search-results,.jobsearch-ResultsList,nav,footer,aside,form:not(:has(h1,[itemprop="description"],.job-description,[data-automation-id="jobPostingDescription"])),[hidden],[aria-hidden=true],.related-jobs,.recommended-jobs,[class*="similar-jobs" i],[data-testid*="job-card"],.job-card-container,.jobs-search-results-list,[class*="job-recommendation"]';
  let scopeDoc=document, rootCache=null;
  function activeRoot(){
    if(rootCache)return rootCache;

    for(const selector of ['[data-testid="job-details"]','.jobs-search__job-details','.job-view-layout','[data-testid="job-detail"]','.job-details-pane','.jobs-details__main-content','.jobs-search__job-details--container','[data-automation-id="jobPostingPage"]','#jobsearch-ViewjobPaneWrapper','.jobsearch-JobComponent','.job-post','main','article']){
      const visible=[...scopeDoc.querySelectorAll(selector)].filter(x=>x.getClientRects().length&&!x.closest(exclude));
      const root=visible.find(x=>x.matches('[aria-selected=true],[data-active=true],.active'))||visible[0];
      if(root)return rootCache=root;
    }
    return rootCache=scopeDoc.body||scopeDoc;
  }
  function postingText(el){
    if(!el)return '';
    if(el.innerText!=null&&!el.querySelector(exclude))return el.innerText.trim();
    const out=[];
    function walk(n){
      if(n.nodeType===3){out.push(n.nodeValue);return}
      if(n.nodeType!==1||n.matches(exclude+',script,style,template,noscript')||getComputedStyle(n).display==='none'||getComputedStyle(n).visibility==='hidden')return;
      const block=n.tagName==='BR'||/^(block|flex|grid|list-item|table-row)$/.test(getComputedStyle(n).display);
      if(block)out.push('\n');
      n.childNodes.forEach(walk);
      if(block)out.push('\n');
    }
    if(el.nodeType===11)el.childNodes.forEach(walk);else walk(el);return out.join('').replace(/[ \t]+/g,' ').trim();
  }
  function firstMatchText(selectors) {
    const scope=activeRoot();
    for (const sel of selectors) {
      try {
        const el = Array.from(scope.querySelectorAll(sel)).find(x=>!x.closest(exclude)&&x.getClientRects().length);
        const text = el?.innerText?.replace(/\s+/g,' ').trim()||textOf(el);
        if (text && text.length >= 2 && text.length <= 200) return text;
      } catch (_) { /* selector unsupported in this doc, keep scanning */ }
    }
    return '';
  }

  function bestDescriptionBlock(){
    const scope=activeRoot();
    if(scope.querySelectorAll('article h1').length>1)return {text:'',matchedKnownSelector:false};
    for(const sel of DESCRIPTION_SELECTORS){
      const selector=['.posting-requirements','[data-qa="job-description"]','#st-jobDescription'].includes(sel)?
       '.posting-requirements,[data-qa="job-description"],.posting-page .section-wrapper,#st-jobDescription,#st-qualifications,#st-additionalInformation':sel;
      const nodes=[...scope.querySelectorAll(selector)].filter(n=>n.getClientRects().length&&!n.closest(exclude));
      if(nodes.length>1&&selector===sel&&nodes.filter(n=>!nodes.some(o=>o!==n&&o.contains(n))).length>1){
        const selected=nodes.find(n=>n.closest('[aria-selected=true],.active,[data-active=true]'));
        if(selected)return {text:postingText(selected),matchedKnownSelector:true};
        if(nodes.filter(n=>n.closest('article,[role=listitem]')).length>1)continue;
      }
      const text=[...new Set(nodes.filter(n=>!nodes.some(o=>o!==n&&o.contains(n))).map(postingText))].join('\n');
      if(text.length>12)return {text,matchedKnownSelector:true};
    }
    const text=postingText(scope);
    if(/\b(?:responsibilities|qualifications|requirements|what you.ll do|job description|what you bring|skills required|your profile|essential duties)\b/i.test(text))return {text,matchedKnownSelector:false};
    if(scope!==scopeDoc.body||/^(?:requirements|qualifications|responsibilities|minimum qualifications)\s*:?$/im.test(text))return {text,matchedKnownSelector:false};
    return {text:'',matchedKnownSelector:false};
  }

  // ── 1. schema.org JobPosting JSON-LD (LinkedIn, Indeed, Greenhouse, many ATS) ──
  function fromJsonLd() {
    const jobs=[],refs=new Map();
    function visit(data){
      if(Array.isArray(data)){data.forEach(visit);return}
      if(!data||typeof data!=='object')return;
      if(data['@id']&&data.name)refs.set(data['@id'],data);
      if([data['@type']].flat().some(t=>/^(?:https?:\/\/schema\.org\/)?JobPosting$/i.test(t)))jobs.push(data);
      for(const k of ['@graph','mainEntity','itemListElement','item'])visit(data[k]);
    }
    for(const script of scopeDoc.querySelectorAll('script[type="application/ld+json"]')){
      try{visit(JSON.parse(script.textContent))}catch{}
    }
    const normalize=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
    const heading=normalize(firstMatchText(['[data-automation-id="jobPostingHeader"]','.job-details-jobs-unified-top-card__job-title','h1']));
    const address=url=>{try{const u=new URL(url,window.location.href);return u.origin+u.pathname.replace(/\/$/,'')+['jobId','gh_jid','token','currentJobId','jk','vjk','job_id','id'].map(k=>u.searchParams.get(k)||'').join('|')}catch{return ''}};
    const points=j=>Number(!!j.url&&address(j.url)===address(window.location.href))*5+Number(heading&&heading===normalize(j.title)||false)*3;
    const [job,second]=jobs.sort((a,b)=>points(b)-points(a));
    if(!job||second&&points(job)===points(second))return null;
    if(heading&&job.title&&!points(job)&&!heading.includes(normalize(job.title))&&!normalize(job.title).includes(heading)&&scopeDoc.querySelector('main h1')&&/requirements|qualifications/i.test(scopeDoc.querySelector('main').innerText))return null;
    try{
      const org=[job.hiringOrganization].flat()[0];
      const label=v=>typeof v==='string'?v:v?.name||'';
      const places=[job.jobLocation].flat().filter(Boolean).map(p=>{
        const a=p.address||p;
        return typeof a==='string'?a:[a.addressLocality,a.addressRegion,label(a.addressCountry)].filter(Boolean).join(', ')||label(p);
      }).filter(Boolean);
      const remote=/telecommute|remote/i.test(job.jobLocationType||'');
      if(remote&&!places.length)places.push(...[job.applicantLocationRequirements].flat().map(label).filter(Boolean));
      const location=[...new Set(places)].join(' / ');
      const pay=job.baseSalary,range=pay?.value??pay;
      const amounts=[range?.minValue,range?.maxValue].filter(x=>x!=null);
      if(!amounts.length)amounts.push(range?.value??range);
      const unit=String(range?.unitText||pay?.unitText||'').toLowerCase();
      const currency=String(pay?.currency||job.salaryCurrency||'').toUpperCase();
      const salary=amounts.every(n=>['string','number'].includes(typeof n)&&Number.isFinite(+n)&&+n>0)?
        [currency,amounts.map(n=>(+n).toLocaleString('en-US')).join(' – ')].filter(Boolean).join(' ')+(unit?'/'+unit:''):'';
      return {
          title:stripHtml(String(job.title||'')),
          company:label(org)||label(refs.get(org?.['@id'])),
          location,workMode:workMode([job.jobLocationType,job.employmentType].flat().join('\n')),
          employmentType:[job.employmentType].flat().filter(x=>typeof x==='string').map(x=>x.toLowerCase().replace(/_/g,'-').replace(/^./,c=>c.toUpperCase())).join(' / '),
          salary,
          mainText:stripHtml(String(job.description||"")),
          description: [stripHtml(String(job.description||'')),...['qualifications','skills','experienceRequirements','educationRequirements','responsibilities','jobBenefits'].map(k=>{
            const value=[job[k]].flat().map(x=>typeof x==='string'?x:(Number.isFinite(x?.monthsOfExperience)?x.monthsOfExperience+' months of experience':x?.name||x?.description)).filter(x=>typeof x==='string').map(stripHtml).join('\n');
            if(!value||stripHtml(String(job.description||'')).includes(value))return '';
            return ({skills:'Skills',qualifications:'Qualifications',experienceRequirements:'Required experience',educationRequirements:'Requirements',responsibilities:'Responsibilities',jobBenefits:'Benefits'}[k])+':\n'+value;
          })].filter(Boolean).join('\n'),
          source: 'json-ld'
        };
      }catch{return null}
  }

  // ── 2. Generic DOM heuristics (fallback for sites without JSON-LD) ──
  const regions=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' '));
  function validCity(v){
    const pair=String(v||'').trim().match(/^([\p{Lu}][\p{L}.'-]*(?: [\p{L}.'-]+){0,4}),\s*([A-Z]{2}|[\p{L} ]+?)(?:,\s*(?:US|USA|United States|Canada))?$/u);
    return !!pair&&(regions.has(pair[2])||COUNTRY_NAMES.includes(pair[2]))&&!/^(DBAs?|SQL|BI|IT|HR|ETL|API|QA)$/i.test(pair[1]);
  }
  function cleanPlace(s){
    const t=String(s||'').replace(/^(?:job )?locations?\s*:?\s*/i,'').split(/[|•·]|\s+(?:Department|Job type|Employment type):/i)[0].trim();
    if(!t||t.length>110||/DBAs?\b|^BI\b|^(?:department|job type|company|salary|requirements|overview)\b|[$€]|applicants?|ago\b/i.test(t))return '';
    if(/^[^,]+,\s*[A-Z]{2}$/.test(t)&&!validCity(t))return '';
    return t;
  }
  function compensation(text){
    const money=/(?:(?:USD|CAD|AUD|EUR|GBP|INR)\s*[$£€₹]?|[$£€₹])\s*(\d[\d,]*(?:\.\d+)?[kK]?)\s*(?:[-–—]|to)\s*(?:(?:USD|CAD|AUD|EUR|GBP|INR)\s*)?[$£€₹]?\s*(\d[\d,]*(?:\.\d+)?[kK]?)(?:\s*(?:USD|CAD|AUD|EUR|GBP|INR))?(?:\s*(?:\/|per\s+|an?\s+)?\s*(?:hourly|annually|annum|hours?|years?|months?|weeks?|hr|yr)\b)?/gi;
    const number=v=>parseFloat(v.replace(/,/g,''))*(/k$/i.test(v)?1000:1);
    const lines=String(text||'').split(/\n|(?<=[.!?])\s+(?=[A-Z])/).map(x=>x.trim());
    const candidates=[];
    for(let i=0;i<lines.length;i++){
      const row=lines[i],label=/\b(salary|pay|compensation|wage|base rate)\b/i;
      const direct=label.test(row)||(/^[$£€₹\d]|^(?:USD|CAD|AUD|EUR|GBP|INR)\b/.test(row)&&label.test(lines[i-1]||''));
      if(/(?:bonus|allowance|equity|relocation|reimbursement).{0,18}[$£€₹]/i.test(row)&&!/(?:base (?:salary|pay)|salary range)/i.test(row))continue;
      if(direct){
        const range=row.match(/\b\d{2,3}(?:,\d{3})*(?:\.\d+)?[kK]?\s*(?:[-–—]|to)\s*\d{2,3}(?:,\d{3})*(?:\.\d+)?[kK]?\s*(?:USD|CAD|EUR|GBP|INR|LPA|lakhs?)\b(?:\s*(?:\/|per )\s*(?:year|hour|month))?/i);
        if(range&&!/[$£€₹]/.test(row))candidates.push({value:range[0],rank:3});
      }
      if(/bonus|reimbursement|deductible|allowance|tuition|stock options|401\s*\(?k/i.test(row)&&!label.test(row))continue;
      for(const m of row.matchAll(money)){
        if(number(m[1])>0&&number(m[2])>=number(m[1]))candidates.push({value:m[0].trim(),rank:direct?4:2});
      }
      if(direct){
        const single=row.match(/(?:(?:USD|CAD|AUD|EUR|GBP|INR)\s*[$£€₹]?|[$£€₹])\s*(\d[\d,]*(?:\.\d+)?k?)\s*(?:\/|per\s+|an?\s+)?\s*(?:hourly|annually|annum|hours?|years?|months?|weeks?|hr|yr)\b/i);
        if(single&&number(single[1])>0)candidates.push({value:single[0],rank:1});
      }
    }
    const best=candidates.sort((a,b)=>b.rank-a.rank)[0];
    return best&&!candidates.some(c=>c.rank===best.rank&&c.value!==best.value)?best.value:'';
  }
  // Only complete, visible sentences can become a card. Preserve units and negations.
  function brief(description){
    const groups=[[],[]],seen=new Set();
    let section='';
    for(let row of String(description||'').split(/\n|[•▪●]|(?<=[.!?])\s+(?=[A-Z0-9])/)){
      row=row.replace(/^\s*[-–*]\s+/,'').replace(/\s+/g,' ').trim();
      const heading=row.match(/^((?:(?:required|basic|desired|minimum|preferred|technical|key|essential|core|primary)\s+){0,2}(?:skills|experience|qualifications|requirements|responsibilities|duties|benefits|competencies)|what you(?:'|’)ll (?:do|need)|what you bring|about (?:us|the company|the role)|who we are|position overview|what we are looking for|why join us|job description|nice to have|must have)(?:\s*:\s*|$)/i);
      if(heading){section=heading[1];row=row.slice(heading[0].length)}
      if(/^(similar jobs|related jobs|application questions|submit application|apply for this job)\b/i.test(row))break;
      if(!row||row.length>340||/about us|about the company|who we are/i.test(section)||/discriminat|privacy|protected status|reasonable accommodation|salary|compensation|[$£€₹]\s*\d|^apply|^our company|^we (have|are)|\?$|@|years? in business|about us\b|^join |global leader in|^the ideal candidate combines|^grow your career|^we empower /i.test(row))continue;
      const key=row.toLowerCase().replace(/\W+/g,' ').trim();
      if(seen.has(key))continue;
      const scope=/^work on\b/i.test(row)&&/solutions|services|projects|products|platforms/i.test(row);
      const growth=/professional development|training opportunities|tuition reimbursement|career advancement/i.test(row)&&!/\b(?:experience|must|required)\b/i.test(row);
      const condition=scope||growth||/background check|willing to work|in[- ]office|in the office|on[- ]site|remote (?:work|position|role)|hybrid (?:work|schedule|role)|travel|sponsor(?:ship)?|work authori[zs]ation|clearance|relocation|(?:medical|dental|life|health|vision|disability) insurance|paid (?:leave|holidays|time off)|401\s*\(?k|equal opportunity employer/i.test(row);
      const degree=/\b(bachelor|degree|master['’]s|ph\.?d|diploma|certification)\b/i.test(row);
      const years=/\d+\s*\+?\s*(?:years?|yrs?|months?)\b/i.test(row)&&!/years? (?:old|of age|of service|ago)/i.test(row);
      const duty=/^(?:you will |you.ll )?(?:design|develop|implement|manage|lead|maintain|create|deliver|drive|support|build|own|partner|collaborate|analy[zs]e|optimize|use|monitor|deploy|operate)\b/i.test(row);
      const requirement=/qualifications|requirements|skills|competencies|what you bring|need|must have|nice to have|experience/i.test(section);
      const qualified=degree||years||/\b(?:proficien\w*|experience (?:in|with|using)|expertise|knowledge of|familiarity with|must have|ability to|strong understanding|is required|hands.on)\b/i.test(row);
      const isQ=!condition&&!/benefits/i.test(section)&&(qualified||requirement&&!duty);
      if(!isQ&&!condition&&!duty&&!/responsibilities|duties|what you.ll do/i.test(section))continue;
      if(row.length<8&&!global.SKVKMatch.detect(row).length)continue;
      seen.add(key);
      const rank=isQ?(years?6:degree?5:qualified?4:2)-(/preferred|nice to have|desired/i.test(section+' '+row)?3:0):scope?7:growth?6:condition?5:duty?4:2;
      groups[Number(isQ)].push({rank,row});
    }
    return groups.map(g=>g.sort((a,b)=>b.rank-a.rank).slice(0,3).map(x=>x.row));
  }
  function postingHighlights(description){return brief(description)[0]}
  function workMode(value){
    const modes=new Set();
    for(const row of String(value||'').replace(/[‐‑–_]/g,'-').split(/\n|[|•·]|(?<=[.!?])\s+/)){
      if(/\b(no|not|never|without|non-|unavailable|cannot|isn't|isn’t|doesn't|doesn’t)\b/i.test(row)||/hybrid (cloud|infrastructure|systems?|platform|solutions?|architecture)|remote (access|support|sensing|control|desktop|server)/i.test(row))continue;
      const mode=row.match(/\b(hybrid|telecommute|fully remote|remote|on[ -]?site|in the office|in[ -]office)\b/i);
      if(!mode)continue;
      if(/^(?:not|non)[ -]/i.test(row.trim())||/\b(?:hybrid|remote|on[ -]?site)\s+(?:is )?(?:unavailable|not available|not allowed)/i.test(row))continue;
      if(row.length>45&&!/(?:work|schedule|arrangement|position|location|office|role|model|days|job|policy|based|workplace)/i.test(row))continue;
      modes.add(/hybrid/i.test(mode[1])?'Hybrid':/remote|telecommute/i.test(mode[1])?'Remote':'On-site');
    }
    return modes.size===1?[...modes][0]:'';
  }
  function normalizeType(value){
    const matches=String(value||'').replace(/[‐‑–_]/g,'-').match(/\b(?:full[- ]?time|part[- ]?time|contract(?:[- ]to[- ]hire|or)?|intern(?:ship)?|temp(?:orary)?|freelance|seasonal|permanent|volunteer|per diem|other)\b/gi)||[];
    return [...new Set(matches.map(m=>m.toLowerCase().replace(/^(full|part)[ -]?time/,'$1-time').replace(/^contractor$/,'contract').replace(/^./,c=>c.toUpperCase())))].join(' / ');
  }
  function fromDom() {
    let title =
      firstMatchText(['[data-qa="job-title"]','[data-test="job-title"]','[data-ui="job-title"]','.job-title','.jobTitle','.topcard__title','[role="heading"][aria-level="1"]','.jobsearch-JobInfoHeader-title','[data-testid="job-title"]','[itemprop="title"]','.app-title','[data-automation-id="jobPostingHeader"]','.job-details-jobs-unified-top-card__job-title','.posting-headline h2','.job__title','main h1','h1']) ||
      firstMatchText(['h2','[role="heading"]'])?.match(/^.{0,95}\b(?:engineer|manager|developer|analyst|designer|consultant|scientist|specialist|associate|nurse|director|architect)\b.{0,45}$/i)?.[0]||
      scopeDoc.querySelector('meta[property="og:title"]')?.content?.split(/\s+[-|–]\s+/)[0]||
      (scopeDoc.title||document.title).split(/\s+[-|–]\s+/)[0].trim();

    const root=activeRoot();
    const bodyText=postingText(root).split(/^\s*(?:related jobs|similar jobs|recommended jobs|submit application)\s*$/im)[0];
    const block=bestDescriptionBlock(),matchedKnownSelector=block.matchedKnownSelector;
    const description=block.text.split(/^\s*(?:similar jobs|recommended jobs|related jobs|application questions|submit application)\s*:?\s*$/im)[0];
    const meta=(name)=>scopeDoc.querySelector('meta[property="'+name+'"],meta[name="'+name+'"]')?.content?.trim()||'';
    const header=bodyText.split(/^\s*(?:overview|responsibilities|requirements|job description|about the role|qualifications)\s*:?\s*$/im)[0].slice(0,1200);
    const labeled=(name)=>bodyText.match(new RegExp('^\\s*(?:'+name+')(?:[ \\t]*[:–-][ \\t]*|[ \\t]*\\n)[ \\t]*([^\\n|•]{2,110})','im'))?.[1]?.trim()||'';
    const prop=name=>scopeDoc.querySelector('meta[itemprop="'+name+'"]')?.content?.trim()||'';
    const labelTitle=labeled('job title|position title|role title|designation');
    if(labelTitle&&(!title||/^(?:careers|open jobs|jobs|job details|job description|apply now|job posting|position details|apply for .+)$/i.test(title)))title=labelTitle;
    if(!title||/^(?:careers|open jobs|jobs|job details|job description|apply now|job posting|position details|apply for .+)$/i.test(title)){
      const line=header.split('\n').map(l=>l.trim()).find(l=>l.length<90&&!/[.!?:]$/.test(l)&&/\b(?:engineer|developer|designer|analyst|manager|technician|coordinator|accountant|scientist|specialist|nurse|architect|consultant)\b/i.test(l));
      if(line)title=line;
    }
    const kind=prop('employmentType')||firstMatchText(['[itemprop="employmentType"]','[data-automation-id="time"]','[data-automation-id="timeType"]','.posting-categories .commitment','.employment-type','[data-testid="job-type"]','.job-type'])||labeled('employment type|job type|time type|position type')||meta('job:employment_type');
    const workLabel=firstMatchText(['[data-automation-id="remoteType"]','[data-testid="workplace-type"]','.workplace-type','.work-mode','.posting-categories .workplaceTypes'])||labeled('workplace type|work type|work mode|work arrangement|work model|workplace|remote type|location type|office policy|work schedule');
    const arrangement=workMode(workLabel)||workMode(kind)||workMode(header)||workMode(description.split('\n').filter(l=>/\b(work|role|arrangement|schedule|position|workplace|office|location|model)\b/i.test(l)||/^(hybrid|remote|on[- ]?site)$/i.test(l.trim())).join('\n'));
    const employmentType=normalizeType(kind)||normalizeType(bodyText.match(/\b(full[ -]?time|part[ -]?time|contract(?:or)?|permanent)\s+(?:employment|position|role|job|opportunity|at the office|at the .{1,30} HQ)\b/i)?.[1])||normalizeType(header.match(/\b(?:hybrid|on[- ]site|remote)\s*(?:[,/·|•-]\s*|\s+)(full[ _-]?time|part[ _-]?time|contract(?:or)?|internship|temporary|permanent)\b/i)?.[1])||normalizeType(header.split(/\n|[|•·]/).find(l=>/^(?:full[ _-]?time|part[ _-]?time|contract(?:or)?|internship|temporary|freelance|permanent)\b/i.test(l.trim())&&l.length<48)||bodyText.match(/\b(?:a|this is a|seeking a|hiring a)\s+((?:full|part)[ -]?time|contract|temporary|permanent)\s+(?:role|position|job|opportunity)\b/i)?.[1]);
    const pay=firstMatchText(['[data-automation-id="salary"]','[data-testid="salaryInfoAndJobType"]','#salaryInfoAndJobType','.salary-range','[itemprop="baseSalary"]']);
    const salary=(pay&&compensation('Salary: '+pay))||compensation(bodyText);
    const city=prop('addressLocality')||meta('job:location:city')||meta('geo.placename');
    const explicit=(city?[city,prop('addressRegion')||meta('job:location:region')].filter(Boolean).join(', '):'')||labeled('job location|location(?:s|\\(s\\))?|work location|office location|location type and city')||meta('job:location');
    const geo=header.split(/\n|[•|·]/).map(x=>x.trim()).find(x=>validCity(x));
    const location=[firstMatchText(LOCATION_SELECTORS),explicit,geo,bodyText.match(/\b(?:based in|located in|office in|HQ in|headquarters in)\s+([A-Z][\p{L} .'-]{1,38},\s*[A-Z]{2})\b/u)?.[1]].map(cleanPlace).find(Boolean)||'';

    // Company: known-site selectors first (reliable, structured). Falls
    // back to reading the <title> tag — job pages commonly format it as
    // "Job Title at Company | Site" or "Job Title - Company - Site" — which
    // is far less noisy than the old approach of regex-scanning the whole
    // visible page body for the word "at" (that matched phrases like
    // "experience at least 3 years" just as happily as a real company).
    let company = firstMatchText(COMPANY_SELECTORS);
    if (!company) {
      const atMatch = (scopeDoc.title||document.title).match(/\bat\s+([A-Z][\w&.,'\- ]{1,40})\b/);
      const candidate = atMatch ? atMatch[1].trim() : '';
      if (candidate && !COMPANY_STOPWORDS.has(candidate.toLowerCase())) company = candidate;
    }
    if(!company){
      const at=title.match(/^(.{3,90})\s+(?:at|@)\s+([^|]{2,70})$/i);
      if(at){title=at[1].trim();company=at[2].trim()}
    }
    const employer=meta('job:company')||labeled('company|employer|hiring organization');
    const site=meta('og:site_name').replace(/\s*(?:careers|jobs)$/i,'').trim();
    if(!company&&employer)company=employer;
    if(!company&&site&&!/jobvite|icims|workable|glassdoor|dice|careers|jobs|greenhouse|lever|workday|indeed|linkedin|smartrecruiters|ashby|job board|ziprecruiter/i.test(site))company=site;
    if(/^(?:us|the role|this role|the job|the team|our team|this position|the company|the opportunity)$/i.test(company))company='';
    return { title, company, location, workMode:arrangement, employmentType, salary, description, source: matchedKnownSelector ? 'dom-known' : 'dom-generic' };
  }

  // ── 3. Skill + qualification mining from the description text ──
  function detectExperienceLevel(description) {
    const years = description.match(/\b(\d{1,2})\+?\s*(?:(?:to|-|–|—)\s*\d{1,2}\s*)?years?\b/i);
    const seniority = (description.match(/\b(Senior|Junior|Mid[- ]?level|Entry[- ]?level|Lead|Principal|Staff)\b/i) || [])[1];
    return {
      years: years ? years[0] : '',
      seniority: seniority || ''
    };
  }

  function readRoot() {
    const structured=fromJsonLd();
    const base=structured||fromDom();
    if(structured){
      const dom=fromDom();
      const norm=v=>String(v||'').trim().toLowerCase().replace(/\s+/g,' ');
      const visibleTitle=firstMatchText(['[data-qa="job-title"]','[data-test="job-title"]','[data-ui="job-title"]','.job-title','.jobTitle','.topcard__title','[role="heading"][aria-level="1"]','.jobsearch-JobInfoHeader-title','[data-testid="job-title"]','[itemprop="title"]','.app-title','[data-automation-id="jobPostingHeader"]','.job-details-jobs-unified-top-card__job-title','.posting-headline h2','.job__title','h1']);
      const same=(!base.title||!visibleTitle||norm(visibleTitle)===norm(base.title))&&
        (!base.company||!dom.company||norm(base.company)===norm(dom.company));
      if(same){
        if(dom.workMode)base.workMode=dom.workMode;
        if(dom.source==='dom-known'&&firstMatchText(LOCATION_SELECTORS)&&dom.location&&!base.location.includes(' / '))base.location=dom.location;
        if(dom.source==='dom-known'&&dom.description.length>base.mainText.length&&
           (base.mainText.length<180||norm(dom.description).includes(norm(base.mainText).slice(0,100)))){
          const extra=base.description.slice(base.mainText.length).trim();
          base.description=[dom.description,extra].filter(Boolean).join('\n');
          base.source='dom-known';
        }
        if(!base.salary)base.salary=compensation(base.description)||dom.salary;
        if(!normalizeType(base.employmentType)&&dom.employmentType)base.employmentType=dom.employmentType;
        for(const field of ['title','company','location','employmentType','salary','description'])if(!base[field])base[field]=dom[field];
      }else if(dom.source==='dom-known'&&visibleTitle&&(norm(base.title)!==norm(visibleTitle)||firstMatchText(COMPANY_SELECTORS)))return finalize(dom);
    }
    return finalize(base);
  }
  function parseJobFromPage(){
    const candidates=[],roots=[document];let primary;
    try{
      for(let i=0;i<roots.length&&i<18;i++){
        scopeDoc=roots[i];rootCache=null;
        const job=readRoot();if(i===0)primary=job;
        if(job&&isLikelyJobPosting(job))candidates.push(job);
        if(job&&job.description.length>250&&job.source==='dom-known'&&job.qualificationPhrases.length)break;
        for(const el of scopeDoc.querySelectorAll('*')){
          if(el.id==='skvk-assistant-host')continue;
          if(el.shadowRoot&&el.getClientRects().length)roots.push(el.shadowRoot);
          if(el.localName==='iframe'&&el.getClientRects().length){
            try{if(el.contentDocument?.body)roots.push(el.contentDocument)}catch{}
          }
        }
      }
    }finally{scopeDoc=document;rootCache=null}
    const rank=j=>(j.source==='dom-generic'?0:3)+Math.min(4,j.description.length/250)+j.qualificationPhrases.length+Math.min(3,j.skillsFound.length);
    return candidates.sort((a,b)=>rank(b)-rank(a))[0]||primary;
  }
  function finalize(base){
    if (!base.title) return null;
    delete base.mainText;
    base.description=String(base.description||'').split(/^\s*(?:similar jobs|recommended jobs|related jobs|submit application|application questions)\s*:?\s*$/im)[0];
    base.employmentType=normalizeType(base.employmentType||base.description?.match(/^(?:employment type|time type|job type|position type)\s*:\s*([^\n]+)/im)?.[1]);
    base.workMode=base.workMode||workMode(base.location)||workMode(base.description?.split('\n').filter(l=>/\b(work|role|arrangement|schedule|position|workplace|office|location|model|employment type|job type)\b/i.test(l)||/^(hybrid|remote|on[- ]?site)$/i.test(l.trim())).join('\n'));
    base.location=cleanPlace(String(base.location||'').replace(/^(?:Remote|Hybrid|On[- ]?site)\s*(?:·\s*|$)|\s*\((?:Hybrid|Remote|On[- ]?site)\)$/ig,''));

    if(!base.location){
      const row=String(base.description||'').match(/^(?:job )?location:\s*([^\n]{2,90})/im);
      base.location=cleanPlace(row?.[1]);
    }

    const description = String(base.description||'').replace(/^\s*apply now\s*$/gim,'').split(/^\s*(?:apply (?:now|for this job|to this job)|create a job alert|similar jobs|voluntary self.identification|submit application|first name\s*\*|recommended jobs|related jobs)\s*[:*]?\s*$/im)[0].replace(/\n{3,}/g,'\n\n').trim();
    base.salary=base.salary||compensation(description);
    if(!base.employmentType)base.employmentType=normalizeType(description.match(/\b(full[- ]time|part[- ]time|permanent|contract)\s+(?:position|role|employment|job|opportunity)\b/i)?.[1]);
    const explicitMode=description.match(/^(?:work(?:place)? (?:type|mode|arrangement|model|schedule)|workplace|remote type|location type|office policy|job type|employment type)\s*[:–-]\s*([^\n]+)/im);
    base.workMode=workMode(explicitMode?.[1])||base.workMode;
    base.company=String(base.company||'').replace(/^(?:jobs|careers|apply)\s+(?:at|for|with)\s+/i,'').replace(/\s+careers$/i,'').trim();
    base.location=base.location.replace(/,\s*/g,', ').replace(/\bflorida\b/ig,'Florida');
    const {skillsFound,themes}=global.SKVKMatch.compareJob({},{description});
    const [highlights,qualificationPhrases]=brief(description);
    const experience = detectExperienceLevel(qualificationPhrases.join(" "));

    return {
      ...base,description,
      url: location.href,
      skillsFound, themes,
      qualificationPhrases,
      highlights,
      experience
    };
  }

  // ── 4. "Is this actually a job posting?" confidence check ───────────────
  // Runs AFTER parsing (unlike the old pre-parse URL allowlist, which
  // blocked the panel from even trying to read pages whose URL didn't
  // happen to contain "job"/"career"/etc — missing large boards like
  // Indeed, ZipRecruiter, Glassdoor, Ashby, SmartRecruiters, Dice, iCIMS...
  // whenever their URL path didn't literally spell it out). Combines
  // several independent signals so a single false one doesn't flip the
  // verdict either way — a strong signal (JSON-LD, a known ATS selector)
  // is enough on its own; weaker signals need to agree with each other.
  const JOB_URL_HINT = /\b(job|jobs|career|careers|greenhouse|lever\.co|workday|myworkdayjobs|jobright|ashbyhq|smartrecruiters|icims|taleo|dice|monster|ziprecruiter|breezy\.hr|recruitee|workable|bamboohr|successfactors|wellfound|glassdoor)\b/i;

  function isLikelyJobPosting(parsed) {
    if (!parsed || !parsed.title||!parsed.description?.trim()) return false;
    if(parsed.source==='dom-generic'&&/^(?:job search|search results|open positions|all jobs|careers|jobs|recommended jobs)$/i.test(parsed.title))return false;
    let score = 0;
    if(/\b(?:engineer|manager|developer|analyst|designer|consultant|scientist|specialist|associate|nurse|director|architect|intern|coordinator|accountant|technician|assistant)\b/i.test(parsed.title))score++;
    if(/\b(?:apply now|apply for this job|employment type|job description|your profile|essential duties|what you bring|what you will do)\b/i.test(parsed.description))score++;
    if(parsed.company&&parsed.location)score++;
    if (parsed.source === 'json-ld') score += 3;
    if (parsed.source === 'dom-known') score += 3;
    if (JOB_URL_HINT.test(location.href)) score += 1;
    if (parsed.employmentType) score += 1;
    if (parsed.qualificationPhrases?.length) score += 1;
    if ((parsed.skillsFound?.length || 0) >= 3) score += 1;
    if (/\b(responsibilities|qualifications|requirements|who you are|what you.?ll do|what you.?ll need)\b/i.test(parsed.description || '')) score += 1;
    if ((parsed.description || '').length > 500) score += 1;
    // Short postings can have an unconventional title and no known tools.
    if(parsed.description.length>=60&&/\b(?:qualifications|requirements|duties|responsibilities)\b/i.test(parsed.description)&&
       /\b(?:apply now|what we offer|experience required|minimum qualifications|job description|how to apply)\b/i.test(parsed.description))return true;
    return score >= 3&&(parsed.source!=='dom-generic'||parsed.description.length>=50);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Some SPA job boards (Workday, LinkedIn, custom React career sites)
  // haven't finished hydrating the description into the DOM at the exact
  // moment the toolbar icon is clicked. Rather than judge the page on a
  // single, possibly-too-early read, re-parse a few times over ~2.5s and
  // keep the first attempt that looks confidently like a real posting.
  async function parseJobFromPageWithRetry(maxWaitMs = 2500, stepMs = 350) {
    let parsed = parseJobFromPage();
    const start = Date.now();
    while ((!isLikelyJobPosting(parsed)||!parsed.description?.trim()) && Date.now() - start < maxWaitMs) {
      await sleep(stepMs);
      const retry = parseJobFromPage();
      if (retry) parsed = retry;
    }
    return parsed;
  }

  global.SKVKParser = { brief, postingHighlights, parseJobFromPage, parseJobFromPageWithRetry, isLikelyJobPosting };
})(typeof window !== 'undefined' ? window : globalThis);
