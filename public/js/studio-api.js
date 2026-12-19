'use strict';
let base='';
const $=id=>document.getElementById(id);
const ext=location.protocol==='chrome-extension:';
async function request(path,data,binary=false,method=data?'POST':'GET'){
 const headers={'Content-Type':'application/json'};
 if(ext){
  const {token}=await chrome.storage.local.get('token');
  if(!token)throw Error('Sign in through the extension and reopen Studio.');
  headers.Authorization='Bearer '+token;
 }
 const res=await fetch(base+'/api/'+path,{method,headers,credentials:ext?'omit':'same-origin',body:JSON.stringify(data)});
 if(binary&&res.ok)return res.blob();
 const json=await res.json().catch(()=>({error:'Server returned an unreadable response ('+res.status+').'}));
 if(!res.ok||json.error)throw Error(res.status===401?'Sign in again and reopen Studio.':json.error||'Request failed.');
 return json;
}
