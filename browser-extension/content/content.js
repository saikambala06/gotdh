// SKVK Assistant — content script
// Orchestrates: parse the page -> load resumes -> render the panel -> wire
// up Enter Manually / Mark as Applied / Tailor Resume / Cover Letter.

(function () {
  if (window.__skvkAssistantLoaded) return;
  window.__skvkAssistantLoaded = true;

  const { parseJobFromPageWithRetry, isLikelyJobPosting } = window.SKVKParser;
  const { SKVKPanel } = window.SKVKPanelUI;
  const { cleanSkill, skillsMatch } = window.SKVKSkillsData;

  let panel = new SKVKPanel();

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const state = {
    job: null,
    manualOverrides: {},
    resumes: [],
    selectedResumeId: null,
    extraSkillsChecked: new Set(),
    applied: false
  };

  function send(type, payload) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type, payload }, (res) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!res) return reject(new Error('No response from extension background'));
        if (!res.ok) return reject(new Error(res.error || 'Request failed'));
        resolve(res.data);
      });
    });
  }

  function currentJob(){return {...state.job,...state.manualOverrides}}
  const keys=['title','company','location','workMode','employmentType','salary'];
  const changedPage=(next,prior)=>!next||[...keys,'description'].some(k=>next[k]!==prior[k]);
  async function readAI(parsed,token,manual=false){
    panel.renderLoading('Checking job details against the posting with Groq…');
    try{
      const metadata=Object.fromEntries(keys.map(k=>[k,parsed[k]||'']));
      const a=await send('job:analyze',{jobTitle:parsed.title,company:parsed.company,jobDescription:parsed.description,metadata});
      if(token!==loadToken||!panel.isOpen)return;
      if(location.href!==state.page)return loadAndRender();
      if(!manual&&changedPage(window.SKVKParser.parseJobFromPage(),parsed))return loadAndRender();
      if(a?.provider!=='groq'||!a.details||!Array.isArray(a.skills))throw Error('No verified response. Check your SKVK server version and Groq settings.');
      const rows=new Set(window.SKVKMatch.postingRows(parsed.description).map(r=>r.text));
      const select=values=>[...new Set((Array.isArray(values)?values:[]).filter(v=>rows.has(v)))].slice(0,3);
      const details={};
      for(const k of keys){
        const value=a.details[k];
        details[k]=typeof value==='string'&&value&&(value===metadata[k]||[...rows].some(r=>r.includes(value)))?value:'';
        if(manual&&metadata[k])details[k]=metadata[k];
      }
      if(!details.title)throw Error('Could not verify the job title. Expand the posting or enter the job details.');
      const aiSkills=a.skills.filter(k=>typeof k==='string'&&rows.has(a.jobSources?.[k])&&a.jobSources[k].includes(k)).slice(0,20);
      const info=window.SKVKMatch.compareJob({},{description:parsed.description,aiSkills});
      state.job={...parsed,...details,ai:true,aiSkills,skillsFound:info.skillsFound,
        qualificationPhrases:select(a.qualifications),highlights:select(a.highlights)};
      state.manualOverrides={};
      if(details.title!==parsed.title||details.company!==parsed.company){
        state.jobId='';state.favorite=state.applied=false;
        const existing=await send('jobs:posting',{jobUrl:parsed.url,title:details.title}).catch(()=>null);
        if(token!==loadToken||!panel.isOpen||location.href!==state.page)return;
        if(existing){state.jobId=existing._id;state.favorite=!!existing.favorite;state.applied=existing.status!=='Saved'}
      }
      if(!manual)send('jobs:trackView',{title:details.title,company:details.company,jobUrl:location.href}).catch(()=>{});
      renderCard();
    }catch(e){
      if(token!==loadToken||!panel.isOpen)return;
      panel.renderError(e.message,()=>manual?readAI(parsed,++loadToken,true):loadAndRender(),'Retry AI extraction');
      const edit=document.createElement('button');edit.textContent='Enter manually';edit.className='jt-btn';edit.onclick=openManualForm;
      panel.bodyEl.append(edit);
    }
  }

  function handleDashboard() {
    send('tabs:openDashboard').catch(() => {});
  }

  async function handleLogin(email, password, onError) {
    try {
      const { user } = await send('auth:login', { email, password });
      panel.setProfile(user, handleLogout, handleDashboard);
      loadAndRender(state.job?.source==='manual');
    } catch (err) {
      onError(err.message || 'Login failed');
    }
  }

  async function handleLogout() {
    loadToken++;state.page=null;state.resumes=[];state.selectedResumeId=null;
    await send('auth:logout').catch(() => {});
    panel.setProfile(null, handleLogout, handleDashboard);
    panel.renderLoginForm(handleLogin);
    state.job = null;
  }

  // Bumped every time loadAndRender() starts. Each running call captures the
  // token it started with and checks it again after every await — if a
  // newer call has started in the meantime (user reloaded, clicked "Yes, I
  // applied", or the SPA navigated to a different posting before the first
  // call's network requests finished), the stale call stops immediately
  // instead of writing its (now out-of-date) resumes/AI-analysis data into
  // state.job. Without this guard, a slow response for job A landing after
  // job B has already started loading would silently splice job A's
  // skills/highlights/qualifications onto job B's card — the "merged data"
  // bug where a posting shows a blend of two different jobs' details.
  let loadToken = 0;

  async function loadAndRender(manual=false) {
    manual=manual===true;
    const myToken = ++loadToken;
    panel.renderLoading('Reading this job posting…');
    // Retries for a couple seconds on SPA boards that hydrate their
    // description after the initial page load, then checks the result
    // against several independent signals (JSON-LD, known ATS containers,
    // URL hints, detected requirements/skills) rather than gating on a
    // fixed URL allowlist before ever attempting to read the page — the
    // old pre-check missed boards like Indeed, ZipRecruiter, Glassdoor,
    // Ashby, and SmartRecruiters whenever their URL didn't literally
    // contain "job" or "career".
    const parsed = manual?{title:'',company:'',location:'',description:'',url:location.href,source:'manual'}:await parseJobFromPageWithRetry();
    if (myToken !== loadToken) return;
    const formOnly=!isLikelyJobPosting(parsed);
    if (formOnly&&!manual) {
      renderNotJobPage();
      return;
    }
    state.expanded=false;
    if(state.job?.title!==parsed?.title||state.job?.company!==parsed?.company){
      state.jobId='';state.favorite=state.applied=false;
    }
    state.raw=parsed;state.job = parsed || {};
    state.manualOverrides = {};
    state.extraSkillsChecked = new Set();
    if(state.page!==location.href){state.page=location.href;state.jobId='';state.favorite=state.applied=false;state.expanded=false}

    const authState = await send('auth:getState').catch(() => ({ loggedIn: false }));
    if (myToken !== loadToken) return;
    panel.setProfile(authState.loggedIn ? authState.user : null, handleLogout, handleDashboard);
    if (!authState.loggedIn) {
      panel.renderLoginForm(handleLogin);
      return;
    }

    try {
      const [records,existing]=await Promise.all([
        send('resumes:list'),
        manual?null:send('jobs:posting',{jobUrl:parsed.url,title:parsed.title}).catch(()=>undefined)
      ]);
      if(myToken!==loadToken)return;
      if(location.href!==state.page)return loadAndRender();
      state.resumes=records;
      if(existing!==undefined){
        state.jobId=existing?._id||'';
        state.applied=!!existing&&existing.status!=='Saved';
        state.favorite=!!existing?.favorite;
      }
    } catch (err) {
      if (myToken !== loadToken) return;
      panel.renderError(`Could not load your resumes: ${err.message}`);
      return;
    }
    if (myToken !== loadToken) return;

    if (!state.resumes.length) {
      panel.renderError('You don\u2019t have any resumes in SKVK yet. Create one in the dashboard, then reload this panel.');
      return;
    }

    state.selectedResumeId = state.resumes.find(r=>r._id===state.selectedResumeId)?._id || state.resumes.find((r) => r.isDefault)?._id || state.resumes[0]._id;

    if(manual)return openManualForm();
    await readAI(parsed,myToken);
  }

  function confirmReload(){
    if(state.busy)return;
    const token=loadToken;
    panel.showReloadConfirm({
      onYes:async()=>{
        if(token!==loadToken)return;
        if(state.page!==location.href)return loadAndRender();
        if(state.applied)return panel.flashNotice('Already in Job Tracker');
        if(await markApplied())panel.flashNotice('Saved to Job Tracker');
      },
      onNo:()=>{if(token===loadToken){panel.bodyEl.scrollTop=0;loadAndRender()}}
    });
  }

  function renderCard() {
    panel.renderJob({
      expanded:state.expanded,onExpand:b=>state.expanded=b,job: currentJob(),
      resumes: state.resumes,
      selectedResumeId: state.selectedResumeId,
      extraSkillsChecked: state.extraSkillsChecked
    });
    wireCardEvents();
    panel.renderFooter({
      onManual: openManualForm,
      onMarkApplied: ()=>markApplied(),onFavorite:()=>markApplied(true),favorite:state.favorite,
      onTailor: tailorResume,
      onCoverLetter: draftCoverLetter,
      onReload: confirmReload,
      applied: state.applied
    });
  }

  function wireCardEvents() {
    const select = panel.panel.querySelector('#jt-resume-select');
    if (select) {

      select.addEventListener('change', (e) => {
        state.extraSkillsChecked.clear(); state.selectedResumeId = e.target.value;
        renderCard();
      });
    }
    panel.panel.querySelectorAll('.jt-chip.selectable').forEach((chip) => {
      chip.addEventListener('click', () => {
        const skill = chip.dataset.skill;
        if (state.extraSkillsChecked.has(skill)) state.extraSkillsChecked.delete(skill);
        else state.extraSkillsChecked.add(skill);
        renderCard();
      });
    });
  }

  function openManualForm() {
    panel.renderManualForm(currentJob(), (values) => {
      if(!values&&!state.job.ai)return renderNotJobPage();
      if (values) {
        if(values.title!==state.job.title||values.company!==state.job.company){state.jobId='';state.favorite=state.applied=false}
        state.extraSkillsChecked.clear();
        return readAI({...state.job,...values},++loadToken,true);
      }
      renderCard();
    });
  }

  async function markApplied(heart=false) {
    if(state.busy||(!heart&&state.applied))return;
    if(state.page!==location.href)return loadAndRender();
    state.busy=true;
    const token=loadToken;
    panel.setButtonBusy('jt-applied', 'Saving…');
    const job = currentJob();
    try {
      const favorite=heart?!state.favorite:state.favorite;
      const saved=state.jobId?await send('jobs:update',{id:state.jobId,patch:heart?{favorite}:{status:'Applied',resumeId:state.selectedResumeId,
        title:job.title,company:job.company||'Unknown',location:job.location,salary:job.salary,
        postingHighlights:job.highlights,postingQualifications:job.qualificationPhrases,workMode:job.workMode,employmentType:job.employmentType,skills:job.skillsFound,notes:job.description}}):await send('jobs:create', {
        resumeId:state.selectedResumeId,postingHighlights:job.highlights,postingQualifications:job.qualificationPhrases,workMode:job.workMode,employmentType:job.employmentType,favorite,
        title: job.title,
        company: job.company || 'Unknown',
        location: job.location,
        salary: job.salary,
        status: heart?'Saved':'Applied',
        source: location.hostname.includes('greenhouse.io')?'Greenhouse':location.hostname,
        jobUrl: job.url,
        notes: job.description,
        skills: job.skillsFound
      });
      if(token!==loadToken)return;
      state.jobId=saved._id;state.applied=saved.status!=='Saved';state.favorite=saved.favorite;
      renderCard();
      return true;
    } catch (err) {
      panel.resetButton('jt-applied');
      alert(`Could not save this application: ${err.message}`);
    }finally{state.busy=false}
  }

  function tailorResume() {
    if(state.page!==location.href)return loadAndRender();
    const job = currentJob();
    send('tabs:openTailor', {aiSkills:job.aiSkills,jobId:state.jobId,jobUrl:job.url,workMode:job.workMode,employmentType:job.employmentType,salary:job.salary,
      location:job.location,
      confirmed:Array.from(state.extraSkillsChecked),
      resumeId: state.selectedResumeId,
      jobTitle: job.title,
      company: job.company,
      jobDescription: job.description
    }).catch((err) => alert(`Could not open Tailor Resume: ${err.message}`));
  }

  async function draftCoverLetter() {
    panel.setButtonBusy('jt-cover', 'Writing…');
    const job = currentJob();
    try {
      const text = await send('resumes:coverLetter', {
        resumeId: state.selectedResumeId,
        jobTitle: job.title,
        company: job.company,
        jobDescription: job.description
      });
      panel.resetButton('jt-cover');
      panel.renderCoverLetter(text);
      panel.panel.querySelector('#jt-copy-cover')?.addEventListener('click', () => {
        const ta = panel.panel.querySelector('#jt-cover-text');
        ta.select();
        navigator.clipboard.writeText(ta.value).catch(() => document.execCommand('copy'));
      });
    } catch (err) {
      panel.resetButton('jt-cover');
      panel.renderResultError(`Cover letter generation failed: ${err.message}`, draftCoverLetter);
    }
  }

  // The panel never opens on its own. It only appears in response to the
  // user clicking the toolbar icon (see background.js). Every open attempts
  // a real parse of the current page (see loadAndRender/isLikelyJobPosting)
  // rather than pre-filtering by URL — that used to block the panel from
  // even trying on boards whose URL didn't happen to contain "job" or
  // "career". Shown when the assistant is opened on a page that doesn't
  // look like a job posting: the panel opens and stays docked as a sidebar
  // (it does NOT auto-close), with the notice centered in the body and a
  // Reload button underneath so the user can re-check after navigating to
  // a listing.
  function renderNotJobPage() {
    state.job = null;
    panel.renderEmptyState(
      "This doesn't look like a job posting page.",
      'Expand the full job description. SKVK will retry as the posting loads.',
      loadAndRender,()=>loadAndRender(true)
    );
    const frames=[...document.querySelectorAll('iframe[src]')].filter(f=>{
      try{
        const url=new URL(f.src);
        return f.getClientRects().length&&url.protocol==='https:'&&url.origin!==location.origin&&
          /(?:^|\.)(?:greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|icims\.com|smartrecruiters\.com|myworkdayjobs\.com|jobvite\.com)$/i.test(url.hostname);
      }catch{return false}
    });
    if(frames.length===1){
      const link=document.createElement('a');link.href=frames[0].src;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent='Open embedded job in a new tab and run SKVK there';
      link.style.cssText='display:block;color:#086449;margin:14px;font-weight:600';
      panel.bodyEl.prepend(link);
    }
  }

  let lastPage=location.href;
  setInterval(()=>{
    if(lastPage===location.href){
      if(panel?.isOpen&&!panel.destroyed&&!state.job&&panel.panel.querySelector('#jt-empty-reload')){
        const found=window.SKVKParser.parseJobFromPage();
        if(isLikelyJobPosting(found))loadAndRender();
      }
      if(panel?.isOpen&&!panel.destroyed&&state.job&&state.job.source!=='manual'&&panel.panel.querySelector('#jt-tailor')&&!state.busy){
        const next=window.SKVKParser.parseJobFromPage();
        if(!isLikelyJobPosting(next))return loadAndRender();
        if(changedPage(next,state.raw))loadAndRender();
      }
      return;
    }
    lastPage=location.href;
    if(panel.isOpen&&!panel.destroyed)loadAndRender();
  },900);
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'panel:toggle') {
      // The X button fully removes the panel host. A later toolbar click must
      // create a brand-new UI instance instead of trying to show a detached
      // DOM node. This keeps the extension closed on the tab until the user
      // explicitly clicks the extension icon again.
      document.querySelectorAll('#skvk-assistant-host').forEach((node) => {
        if (!panel?.host || node !== panel.host) node.remove();
      });
      if (!panel || panel.destroyed || !panel.host.isConnected) {
        panel = new SKVKPanel();
        window.__skvkAssistantPanelDestroyed = false;
      }
      if (!panel.isOpen) {
        panel.open();
        loadAndRender();
      } else {
        panel.close();
      }
      sendResponse({ ok: true });
    }
  });
})();
