const input=document.getElementById('apiBase'), msg=document.getElementById('msg');
chrome.storage.sync.get('apiBase').then(v=>input.value=v.apiBase||'');
document.getElementById('saveBtn').onclick=async()=>{
  try {
    const url=new URL(input.value.trim());
    if(!(/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(url.origin)||/^http:\/\/(localhost|127\.0\.0\.1):4000$/.test(url.origin)))throw Error();
    await chrome.storage.local.remove(['token','user']);
    await chrome.storage.sync.set({apiBase:url.origin});
    msg.textContent='Saved. Reopen the assistant on your job page to sign in.';
  }catch{msg.textContent='Use your HTTPS Vercel deployment or http://localhost:4000.'}
};
