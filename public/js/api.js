// Shared API helper — talks to the Node/Express + MongoDB backend.
// Web authentication uses a server-issued cookie.

const api = {
  async _req(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      credentials: 'include',
      body: body ? JSON.stringify(body) : undefined
    }).catch(()=>{throw Error("Cannot reach SKVK. Check your connection and try again.")});
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.error || ([502,504].includes(res.status)?'Server timed out or failed. Check Vercel function logs and retry.':'Request failed (HTTP '+res.status+').'));
      err.status = res.status;
      throw err;
    }
    return data;
  },
  get(url) { return this._req('GET', url); },
  post(url, body) { return this._req('POST', url, body || {}); },
  put(url, body) { return this._req('PUT', url, body || {}); },
  del(url) { return this._req('DELETE', url); },
  async upload(url, formData) {
    const res = await fetch(url, { method: 'POST', credentials: 'include', body: formData });
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Upload failed');
      err.status = res.status;
      throw err;
    }
    return data;
  }
};

function showToast(message, type = 'success') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function initials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

function timeAgo(dateStr) {
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Guard for pages that require a logged-in user. Redirects to login
// if the session cookie is missing/expired, and otherwise renders
// the user chip in the sidebar.
async function requireSession() {
  try {
    const { user } = await api.get('/api/auth/me');
    document.querySelectorAll('[data-user-name]').forEach((el) => (el.textContent = user.name));
    document.querySelectorAll('[data-user-email]').forEach((el) => (el.textContent = user.email));
    document.querySelectorAll('[data-user-avatar]').forEach((el) => {
      el.textContent = initials(user.name);
      el.style.background = user.avatarColor || '#ff8a3d';
    });
    return user;
  } catch (err) {
    if(err.status===401)window.location.href='/login.html';else showToast(err.message,'error');
    return null;
  }
}

function wireLogout() {
  for (const btn of document.querySelectorAll('[data-logout]')) {
    btn.onclick = () => {
      if (document.querySelector('.logout-confirm')) return;
      const dialog = document.createElement('dialog');
      dialog.className = 'logout-confirm';
      dialog.setAttribute('aria-labelledby','logout-title');
      dialog.setAttribute('aria-describedby','logout-info');
      dialog.innerHTML = `
        <div class="exit-icon" aria-hidden="true"></div>
        <h2 id="logout-title">Log out of SKVK?</h2>
        <p id="logout-info">You’ll need to sign in again to access your dashboard.</p>
        <p role="alert" hidden></p>
        <div class="exit-actions">
          <button type="button" autofocus>No</button>
          <button type="button">Yes</button>
        </div>`;
      dialog.querySelector('.exit-icon').append(btn.querySelector('svg').cloneNode(true));
      const [no,yes] = dialog.querySelectorAll('button');
      const error = dialog.querySelector('[role=alert]');
      no.onclick = () => dialog.close();
      dialog.oncancel = e => { if (yes.disabled) e.preventDefault(); };
      dialog.onclose = () => { dialog.remove(); btn.focus({preventScroll:true}); };
      yes.onclick = async () => {
        if (yes.disabled) return;
        no.disabled = yes.disabled = true;
        error.hidden = true;
        yes.textContent = 'Logging out…';
        try {
          await api.post('/api/auth/logout');
        } catch (err) {
          if (err.status !== 401) {
            error.textContent = 'Couldn’t log out. Please try again.';
            error.hidden = false;
            no.disabled = yes.disabled = false;
            yes.textContent = 'Yes';
            no.focus();
            return;
          }
        }
        window.location.replace('/login.html');
      };
      document.body.append(dialog);
      dialog.showModal();
    };
  }
}
let pendingReads=0;
api.get=async function(url){
 if(++pendingReads===1)document.documentElement.classList.add('fetching');
 try{return await this._req('GET',url)}
 finally{if(!--pendingReads)document.documentElement.classList.remove('fetching')}
};
