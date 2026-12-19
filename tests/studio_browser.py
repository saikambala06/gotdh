import os, shutil, subprocess, time
from playwright.sync_api import sync_playwright
server=subprocess.Popen(['node','tests/studio-server.cjs'])
try:
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox'])
  p=b.new_page(viewport={'width':1400,'height':960})
  p.set_default_timeout(6000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  time.sleep(1.4)
  p.goto('http://127.0.0.1:4132/studio.html')
  p.wait_for_selector('#paper svg text')
  assert p.get_attribute('#paper','data-template')=='Classic'
  assert not p.locator('#attach').count()
  dialogs=[]
  p.fill('#title','Data Engineer III')
  p.fill('#company','Simplot Company')
  p.fill('#city','Boise, ID')
  p.fill('#jd',"Qualifications\nBachelor's degree in Computer Science.\n5+ years of data engineering experience.\nRequired skills: Azure, SQL, Python, Databricks")
  p.click('#job button')
  p.wait_for_selector('.change')
  if os.getenv('SCREEN'):p.screenshot(path='/tmp/studio.png')
  score=float(p.inner_text('#currentScore'))
  p.click('.change .solid')
  assert float(p.inner_text('#currentScore'))>score
  p.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
  p.click('#reset')
  assert float(p.inner_text('#currentScore'))==score
  p.click('#job button')
  p.wait_for_selector('.change')
  assert not p.is_visible('#controls')
  p.locator('#paper text[data-part="skills"]').first.click()
  p.locator('#fields input').first.fill('Temporary manual change')
  p.click('#all')
  assert not p.is_visible("#job") and p.is_visible("#download")
  assert len(dialogs)==0 and not p.is_visible('#controls') and not p.is_visible('#all')
  assert 'Show preview' not in p.inner_text('body')
  assert float(p.inner_text('#currentScore'))>score and p.locator('.change').count()==0
  assert not p.locator('#analysis details[open],#save,#check,#edit,#details').count()
  p.wait_for_selector('#paper text[data-part="targetTitle"]')
  assert 'Data Engineer III' in p.text_content('#paper') and '100%' in p.inner_text('details[data-label="Job title"] summary')
  assert p.locator('#paper text[data-part="targetTitle"]').first.text_content()=='Data Engineer III'
  restored=p.inner_text('#currentScore')
  p.locator('#paper text[data-part="summary"]').first.click()
  p.fill('#fields textarea','Discard this temporary summary.')
  p.select_option('#part','skills')
  p.locator('#fields input').first.fill('Unverified')
  p.select_option('#part','experience')
  p.locator('.roleCard .remove').click()
  assert p.is_disabled('#download')
  p.click('#cancel')
  p.wait_for_function("document.querySelector('#paper').getAttribute('aria-busy')==='false'")
  assert p.inner_text('#currentScore')==restored and not p.is_visible('#controls')
  assert 'Discard this' not in p.text_content('#paper') and 'Delivered SQL' in p.text_content('#paper')
  p.locator('#paper text[data-part="skills"]').first.click()
  assert p.locator('#fields input').evaluate_all('els=>els.map(x=>x.value)')==['SQL','Python','Java']
  p.locator('#fields input').last.fill('TypeScript')
  p.wait_for_function("document.querySelector('#paper').textContent.includes('TypeScript')")
  count=p.locator('#paper rect[data-highlight]').count()
  assert count==2
  p.get_by_text('+ Add skill').click()
  p.locator('#fields input').last.fill('Scala')
  p.wait_for_function("document.querySelector('#paper').textContent.includes('Scala')")
  assert p.locator('#paper rect[data-highlight]').count()==count+1
  p.click('#done')
  p.locator('#paper text[data-part="experience"]').last.click()
  assert p.locator('.roleCard textarea').count()==1
  p.get_by_text('+ Add bullet').click()
  p.locator('.roleCard textarea').last.fill('Created Python reports.')
  p.wait_for_function("document.querySelector('#paper').textContent.includes('Created Python reports.')")
  assert not p.locator('rect[data-highlight="#cce9ff"]').count()
  assert p.locator('rect[data-highlight="#fff0aa"]').count()>=2
  if os.getenv("SCREEN"):p.screenshot(path="/tmp/editor.png")
  assert '100%' in p.inner_text('details[data-label="Credibility"] summary')
  p.click('#done')
  p.locator('#paper text[data-part="summary"]').first.click()
  p.fill('#fields textarea','Built SQL reporting systems for product teams.')
  p.wait_for_function("()=>document.querySelector('#paper').textContent.includes('product teams')")
  p.wait_for_selector('rect[data-highlight="#fff0aa"]')
  p.click('#done')
  with p.expect_popup() as popup:p.click('#download')
  g=popup.value
  g.on('pageerror',lambda e:errors.append(str(e)))
  g.set_default_timeout(9000)
  g.wait_for_function("document.querySelectorAll('.card:not(:disabled) svg').length===6")
  assert len(set(g.locator('.thumb').evaluate_all('nodes=>nodes.map(n=>n.innerHTML)')))==6
  assert 'Professional' not in g.inner_text('#cards')
  assert 'product teams' in g.text_content('.thumb')
  assert 'Target role' not in g.text_content('#cards') and 'Data Engineer III' in g.text_content('#cards')
  assert g.locator('rect[data-highlight]').count()==0
  g.locator('.card').first.click()
  g.wait_for_selector('#pdf:enabled')
  g.select_option('#size','12')
  g.wait_for_selector('#paper text[font-size="12"]')
  g.click('#choose')
  g.locator('.card').nth(1).click()
  g.wait_for_selector('#docx:enabled')
  assert g.input_value('#font')=='Times New Roman'
  for fmt in ['pdf','docx']:
   with g.expect_download() as dl:g.click('#'+fmt)
   assert dl.value.path().stat().st_size>1500
   import zipfile
   if fmt=='docx':
    with zipfile.ZipFile(dl.value.path()) as doc:text=doc.read('word/document.xml').decode()
   else:text=subprocess.check_output(['pdftotext',str(dl.value.path()),'-']).decode()
   assert 'Data Engineer III' in text and 'Target role' not in text
  g.click('#choose')
  g.set_viewport_size({'width':390,'height':850})
  assert g.evaluate('document.documentElement.scrollWidth<=innerWidth')
  g.click('#back')
  p.set_viewport_size({'width':390,'height':850})
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#reset')
  p.wait_for_function("!document.querySelector('#paper').textContent.includes('product teams')")
  assert not dialogs and not p.locator('rect[data-highlight]').count()
  assert not errors,errors
  print('Studio, acceptance, title, credibility, highlights, download and mobile width passed')
finally:
 server.terminate()
