import os, shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox'])
 p=b.new_page()
 p.on('pageerror',lambda e:print('JS ERR',e))
 p.set_default_timeout(4200)
 p.route('**/*',lambda r:r.fulfill(content_type='text/html',body="""<meta charset=utf-8><meta property="og:site_name" content="Esri"><main><h1>Sr. Data Developer</h1><div>DBAs, BI</div><div class="workplace-type">Hybrid</div><div>Redlands, CA • Full-time</div><div class="job-description"><h2>Requirements</h2><p>5+ years working with Python.</p><p>Experience with Azure Synapse, Microsoft Fabric and Databricks</p><p>Strong experience with SQL Server and T-SQL.</p><p>Proficiency in SQL and Python</p><h2>Benefits</h2><p>Health and welfare benefits: medical and dental insurance, 401(k) and profit sharing.</p><p>Base salary is one component of our total rewards strategy.</p><p>$96,408-$166,920/year</p></div></main>"""))
 p.goto('https://jobs.example.org/job/123')
 p.evaluate("""()=>{window.calls=[];window.chrome??={};chrome.runtime={onMessage:{addListener:fn=>window.toggle=fn},sendMessage:({type,payload},cb)=>{calls.push({type,payload});cb({ok:true,data:({'auth:getState':{loggedIn:true,user:{name:'Test',email:'test@x.com'}},'resumes:list':[{_id:'aa',title:'Testing',skills:['Python']}],'job:analyze':{provider:'groq',details:payload?.metadata,skills:['Python','Azure Synapse','Invented'],jobSources:{'Azure Synapse':'Experience with Azure Synapse, Microsoft Fabric and Databricks',Python:'5+ years working with Python.'},qualifications:['Proficiency in SQL and Python','Fake requirement'],highlights:['Health and welfare benefits: medical and dental insurance, 401(k) and profit sharing.','Fake highlight']},'jobs:posting':null,'jobs:create':{_id:'b',status:'Applied'}})[type]})}}}""")
 for f in ['skills-data','job-parser','panel-ui','content']:
  if f=='content':p.evaluate('()=>{const Base=SKVKPanelUI.SKVKPanel;SKVKPanelUI.SKVKPanel=class extends Base{constructor(){super();window.ui=this}}}')
  p.add_script_tag(path="browser-extension/content/"+f+".js")
 p.evaluate("()=>toggle({type:'panel:toggle'},null,()=>{})")
 p.wait_for_timeout(350)
 panel=p.evaluate("ui.panel.innerText")
 assert 'Match analysis' not in panel and 'Source text' not in panel
 assert 'Hybrid' in panel and 'Full-time' in panel and 'Groq' not in panel and '$96,408-$166,920/year' in panel and 'medical and dental insurance' in panel and '1 out of 2' in panel and 'Invented' not in panel and 'Azure Synapse' in panel,panel
 assert p.evaluate("calls.filter(r=>r.type==='job:analyze').length")==1
 assert 'Fake requirement' not in panel and 'Fake highlight' not in panel and 'Proficiency in SQL and Python' in panel
 print('Groq selection and Hybrid + Full-time passed')
 def click(id):
  p.evaluate("ui.shadow.querySelector('#jt-"+id+"').click()")
  p.wait_for_timeout(160)
 click('reload')
 click('modal-yes')
 click('reload')
 click('modal-yes')
 assert p.evaluate("calls.filter(c=>c.type==='jobs:create').length")==1
 data=p.evaluate("calls.find(c=>c.type==='jobs:create').payload")
 assert data['workMode']=='Hybrid' and 'Python' in data['skills'] and 'Azure Synapse' in data['skills'] and data['location']=='Redlands, CA' and data['company']=='Esri' and data['employmentType']=='Full-time',data
 p.evaluate("document.querySelector('h1').innerText='New Role';document.querySelector('main div:nth-child(4)').innerText='Austin, TX • Contract'")
 click('reload')
 click('modal-no')
 assert 'Austin, TX' in p.evaluate('ui.panel.innerText') and 'Contract' in p.evaluate('ui.panel.innerText')
 assert p.evaluate("calls.filter(c=>c.type==='jobs:create').length")==1
 print('Reload flow passed')
 p.evaluate("""()=>{const s=document.createElement('script');s.type='application/ld+json';s.textContent=JSON.stringify({'@type':'JobPosting',title:'New Role',hiringOrganization:{name:'NewCo'},employmentType:'PART_TIME',jobLocation:{address:{addressLocality:'Seattle',addressRegion:'WA'}},description:'<h2>Requirements</h2><p>Strong knowledge of Python and SQL.</p>'});document.head.append(s)}""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert (data['company'],data['location'],data['employmentType'])==('NewCo','Seattle, WA','Part-time'),data
 p.evaluate("""()=>{document.querySelector('script[type="application/ld+json"]').remove();document.querySelector('main div:nth-child(4)').remove()}""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert not data['location'] and not data['employmentType'],data
 print('Structured and missing fields passed')
 p.set_content("""<main><aside><div class="job-location">Wrong, CA</div><h1>Recruiter</h1></aside><div class="jobs-details__main-content"><h1>Automation Engineer</h1><div class="company-name">Example QA</div><div class="job-location">Fort Lauderdale, FL</div><div class="job-type">Contract</div><div class="job-description"><h2>Requirements</h2><p>Experience with TestNG and Jenkins</p><aside>Required skills: Java</aside><form>Must have AWS</form><div class="related-jobs">Experience with Ruby</div><h2>Benefits</h2><p>Dental insurance</p></div></div></main>""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['skillsFound']==['TestNG','Jenkins'] and data['location']=='Fort Lauderdale, FL' and data['company']=='Example QA' and data['employmentType']=='Contract' and data['highlights']==['Dental insurance'],data
 print('Scoped portal test passed')

 for text,expected in [('Work type: Hybrid','Hybrid'),('This position is on-site.','On-site'),('Fully remote','Remote'),('Experience with hybrid cloud and remote access.',''),('This role is not remote.','')]:
  p.set_content('<main><h1>QA Engineer</h1><div>'+text+'</div><div class="job-description">Requirements: Python, SQL, Selenium.</div></main>')
  result=p.evaluate('SKVKParser.parseJobFromPage()')
  assert result['workMode']==expected,(text,result)
 print('Work arrangement and negative cases passed')

 p.set_content("""<script type="application/ld+json">{"@type":"JobPosting","title":"Senior Data Engineer","employmentType":"FULL_TIME","baseSalary":{"currency":"USD","value":{"minValue":0,"maxValue":0,"unitText":"YEAR"}},"description":"<p>Work arrangement: Hybrid</p><p>Compensation Range: USD $88,540.00 - USD $113,500.00/year</p><p>Paid time off and dental insurance.</p>"}</script><main><h1>Senior Data Engineer</h1></main>""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['salary']=='USD $88,540.00 - USD $113,500.00/year' and data['workMode']=='Hybrid' and data['employmentType']=='Full-time',data
 assert data['highlights']==['Paid time off and dental insurance.'],data
 assert not p.evaluate("SKVKParser.postingHighlights('Requirements: SQL',['Paid leave'])")
 print('Salary fallback and verified highlights passed')

 p.set_content("""<script type="application/ld+json">{"@type":"JobPosting","title":"Data Engineer III","description":"Build data products.","hiringOrganization":{"name":"Simplot Company"}}</script>
 <main><div class="job-card"><h1>Wrong role</h1>Must have Kubernetes</div>
 <div class="job-details-pane"><h1>Data Engineer III</h1><div class="company-name">Simplot Company</div>
 <div class="job-location">Boise, ID</div><div class="job-description">
 <p>Build data products.</p><h2>Qualifications</h2><p>Bachelor's degree in Computer Science.</p>
 <p>5+ years of data engineering experience.</p>
 <p>Required skills: Databricks, PySpark, SQL, Python, Azure, Data Modeling, CI/CD, Lakehouse Architecture, Cloud Data Platforms, Azure DevOps, Distributed Data Processing, Agile Methodology</p>
 <p>Candidates must be willing to work in the office full-time at the Simplot HQ in Boise, ID.</p>
 <p>Offer conditioned on completion of a criminal background check.</p>
 <p>Equal Opportunity Employer</p><aside>Must have C++</aside></div></div></main>""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['title']=='Data Engineer III' and data['company']=='Simplot Company' and data['location']=='Boise, ID',data
 assert len(data['skillsFound'])==12 and len(data['highlights'])>=3 and data['workMode']=='On-site',data
 assert 'Kubernetes' not in data['description'] and 'C++' not in data['description']
 print('Reconstructed Simplot fixture passed')
 p.set_content("""<script type="application/ld+json">{"@type":"JobPosting","title":"Data Engineer","description":"Requirements: AWS","hiringOrganization":{"name":"Old Company"}}</script>
 <main><h1>Data Engineer III</h1><div class="company-name">New Company</div><div class="job-description">Requirements: SQL and Python</div></main>""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['title']=='Data Engineer III' and data['company']=='New Company' and 'AWS' not in data['skillsFound'],data
 print('Stale structured posting replaced by active posting')
 p.set_content("""<main><h1>Senior Data Engineer</h1><div class="company-name">Careers at LTM</div><div class="job-location">Tampa,florida</div>
 <div class="job-description"><p>Work arrangement: Hybrid</p><p>Employment type: Full-time</p>
 <p>Compensation range: $115,000 – $145,000 per year</p><p>Relocation bonus $4,000 – $8,000</p>
 <h2>Responsibilities</h2><p>Build SQL pipelines.</p><p>Maintain Python services.</p><p>Lead team reviews.</p><p>Support daily releases.</p>
 <h2>Qualifications</h2><p>5+ years of experience in data engineering.</p><p>Bachelor's degree in engineering.</p><p>Experience with SQL.</p><p>Strong knowledge of Python.</p>
 <h2>Similar jobs</h2><p>Salary $220,000 – $250,000</p></div></main>""")
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['company']=='LTM' and data['location']=='Tampa, Florida' and data['workMode']=='Hybrid' and data['employmentType']=='Full-time',data
 assert data['salary']=='$115,000 – $145,000 per year',data
 assert len(data['highlights'])==len(data['qualificationPhrases'])==3,data
 assert all(q in data['description'] for q in data['highlights']+data['qualificationPhrases'])
 p.set_content('<main><h1>Developer</h1><div class="job-description">Requirements: SQL<br>Tuition reimbursement $1,000 - $3,000</div></main>')
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert not data['salary'] and not data['workMode'] and not data['employmentType'] and len(data['qualificationPhrases'])==1,data
 print('Work terms, exact range, three-item limits and missing data passed')
 p.set_content('<main><div id="root"></div></main>')
 p.evaluate("""()=>{document.querySelector('#root').attachShadow({mode:'open'}).innerHTML='<h1>Systems Engineer</h1><div class="job-description">Requirements: Python and SQL experience required.</div>'}""")
 assert p.evaluate('SKVKParser.parseJobFromPage().title')=='Systems Engineer'
 p.set_content('<iframe srcdoc="<main><h1>Process Engineer</h1><div class=job-description>Requirements: SQL and Python mandatory.</div></main>"></iframe>')
 assert p.evaluate('SKVKParser.parseJobFromPage().title')=='Process Engineer'
 p.set_content('<form><h1>Senior Analyst</h1><div class="job-description">Experience with SQL and Tableau required.</div><textarea>Java</textarea></form>')
 data=p.evaluate('SKVKParser.parseJobFromPage()')
 assert data['title']=='Senior Analyst' and 'Java' not in data['description'] and 'SQL' in data['skillsFound'],data
 print('Open shadow DOM, embedded vacancy and form pages passed')
 p.set_content("""<main><h1>Analytics Engineer</h1><div data-automation-id="jobPostingDescription">
 <p>Join an established commercial insurance company.</p><h2>About Us</h2>
 <p>Our insurance team works across sales and finance using Salesforce.</p>
 <h2>Key Responsibilities</h2><p>Develop reporting tools using DAX and Power BI.</p>
 <h2>Required Technical Skills</h2><p>Experience with Power Query, SQL and PySpark.</p>
 <h2>Minimum Qualifications</h2><p>Bachelor's degree or equivalent experience.</p><p>6+ years of analytics experience.</p>
 <h2>Why Join Us</h2><p>Work on reporting solutions for insurance teams.</p>
 <p>We support ongoing professional development.</p></div></main>""")
 d=p.evaluate('SKVKParser.parseJobFromPage()')
 assert len(d['qualificationPhrases'])==3 and d['qualificationPhrases'][0].startswith('6+'),d
 assert len(d['highlights'])==3 and d['highlights'][0].startswith('Work on') and all('commercial insurance' not in h for h in d['highlights']),d
 assert set(d['skillsFound'])=={'DAX','Power BI','Power Query','SQL','PySpark'},d
 print('Insurance posting excludes marketing and preserves core analytics tools')
