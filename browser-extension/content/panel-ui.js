// SKVK Assistant — side panel UI
// Renders inside a Shadow DOM so host-page CSS can never bleed in or out.

(function (global) {
  const STYLES = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: 'Inter', -apple-system, 'Segoe UI', system-ui, sans-serif; }
    .jt-launcher {
      position: fixed; top: 50%; right: 0; transform: translateY(-50%);
      z-index: 2147483000; background: linear-gradient(135deg, #ff9a4d, #ff5d8f);
      color: #1a1326; border: none; border-radius: 10px 0 0 10px;
      padding: 14px 8px; font-weight: 700; font-size: 12px; letter-spacing: 0.06em;
      writing-mode: vertical-rl; text-orientation: mixed; cursor: pointer;
      box-shadow: -4px 0 18px rgba(0,0,0,0.35);
    }
    .jt-launcher:hover { filter: brightness(1.08); transform: translateY(-50%) translateX(-2px); }
    .jt-launcher:active { transform: translateY(-50%) scale(.98); }
    .jt-panel {
      position: fixed; top: 16px; right: 16px; bottom: 16px; width:min(380px,calc(100vw - 32px));overscroll-behavior:contain;
      z-index: 2147483000; background: #111526; color: #eef0fb;
      border: 1px solid #262d49; border-radius: 16px;
      box-shadow: 0 18px 40px -12px rgba(0,0,0,0.6);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .jt-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 16px; border-bottom: 1px solid #262d49; background: #161b30;
      flex-shrink: 0;
    }
    .jt-brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 14px; }
    .jt-brand .dot { width: 20px; height: 20px; border-radius: 6px; background: linear-gradient(135deg, #ff9a4d, #ff5d8f); flex-shrink:0; }
    .jt-header button.jt-close { background: none; border: none; color: #9aa1c3; font-size: 16px; cursor: pointer; padding: 4px; line-height: 1; }
    .jt-header button.jt-close:hover { color: #eef0fb; }
    .jt-header-right { display: flex; align-items: center; gap: 10px; }
    .jt-profile { position: relative; }
    .jt-avatar { width: 26px; height: 26px; border-radius: 50%; background: linear-gradient(135deg, #ff9a4d, #ff5d8f); color: #1a1326; font-weight: 700; font-size: 12px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: none; }
    .jt-profile-menu { position: absolute; top: 32px; right: 0; background: #1c2238; border: 1px solid #262d49; border-radius: 10px; padding: 8px; min-width: 160px; box-shadow: 0 10px 24px -8px rgba(0,0,0,0.6); z-index: 5; display: none; }
    .jt-profile-menu.open { display: block; }
    .jt-profile-name { font-size: 12.5px; font-weight: 700; color: #eef0fb; padding: 4px 6px; }
    .jt-profile-email { font-size: 11px; color: #6a7196; padding: 0 6px 6px; border-bottom: 1px solid #262d49; margin-bottom: 6px; }
    .jt-dashboard-btn { width: 100%; text-align: left; background: none; border: none; color: #d7dae8; font-size: 12.5px; padding: 6px; border-radius: 6px; cursor: pointer; }
    .jt-dashboard-btn:hover { background: #262d49; }
    .jt-logout-btn { width: 100%; text-align: left; background: none; border: none; color: #ff8fa3; font-size: 12.5px; padding: 6px; border-radius: 6px; cursor: pointer; }
    .jt-logout-btn:hover { background: #262d49; }
    .jt-notice-toast { position: fixed; top: 20px; right: 20px; z-index: 2147483001; background: #1c2238; color: #eef0fb; border: 1px solid #262d49; border-radius: 10px; padding: 10px 14px; font-size: 12.5px; max-width: 280px; box-shadow: 0 10px 24px -8px rgba(0,0,0,0.6); }
    .jt-loading:after{content:"";display:block;height:125px;margin:16px 0;background:linear-gradient(110deg,#1a2038 20%,#343d60 47%,#1a2038 70%) 0 0/220% 100%;mask:repeating-linear-gradient(#000 0 12px,transparent 12px 28px);animation:jt-wave 1.4s infinite}
    @keyframes jt-wave{to{background-position:-186% 0}}
    .jt-panel :is(input,select,textarea){border-radius:12px;transition:box-shadow .2s,border-color .2s}
    .jt-panel :is(input,select,textarea):focus{outline:2px solid #9d93ff;outline-offset:2px}
    @media(prefers-reduced-motion:reduce){*,:after{animation:none!important;transition:none!important}}
    .jt-body { min-height:0;overscroll-behavior:contain;touch-action:pan-y;flex:1; overflow-y: auto; padding: 16px; }
    .jt-body::-webkit-scrollbar { width: 6px; }
    .jt-body::-webkit-scrollbar-thumb { background: #1c2238; border-radius: 6px; }

    .jt-jobtitle { font-size: 16px; font-weight: 700; margin: 0 0 4px; line-height: 1.3; }
    .jt-meta-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    .jt-pill { font-size: 11.5px; padding: 3px 9px; border-radius: 999px; background: #1c2238; color: #9aa1c3; border: 1px solid #262d49; }
    .jt-pill.salary { color: #36d399; border-color: rgba(54,211,153,0.35); background: rgba(54,211,153,0.08); }

    .jt-section { margin-top: 16px; padding-top: 14px; border-top: 1px solid #262d49; }
    .jt-section-title { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #6a7196; font-weight: 700; margin: 0 0 10px; }

    .jt-match-row { display: flex; align-items: center; gap: 14px; }
    .jt-match-copy { flex: 1; font-size: 12.5px; color: #9aa1c3; line-height: 1.5; }
    .jt-match-copy b { color: #eef0fb; }
    .jt-gauge { flex-shrink: 0; }

    .jt-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .jt-chip { font-size: 12px; padding: 5px 10px; border-radius: 8px; background: #1c2238; border: 1px solid #262d49; color: #9aa1c3; display:flex; align-items:center; gap:5px; cursor: default; }
    .jt-chip.matched { color: #36d399; border-color: rgba(54,211,153,0.35); background: rgba(54,211,153,0.08); }
    .jt-chip.selectable { cursor: pointer; }
    .jt-chip.selectable.checked { color: #ffb976; border-color: rgba(255,154,77,0.4); background: rgba(255,154,77,0.1); }
    .jt-chip .check { font-weight: 700; }

    .jt-highlights { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; }
    .jt-highlights li { font-size: 12.5px; color: #d7dae8; display: flex; gap: 8px; align-items: baseline; }
    .jt-highlights li::before { content: '•'; color: #ff9a4d; font-weight: 700; }

    .jt-qual-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .jt-qual-list li { font-size: 12.5px; color: #9aa1c3; line-height: 1.4; padding-left: 14px; position: relative; }
    .jt-qual-list li::before { content: '—'; position: absolute; left: 0; color: #6a7196; }

    .jt-field { margin-bottom: 8px; }
    .jt-field label { font-size: 11px; color: #6a7196; display:block; margin-bottom: 3px; }
    .jt-field input, .jt-field select { width: 100%; background: #0c0f1c; border: 1px solid #262d49; border-radius: 8px; padding: 7px 9px; color: #eef0fb; font-size: 12.5px; }

    .jt-footer { padding: 12px 16px; border-top: 1px solid #262d49; background: #161b30; flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; }
    .jt-btn-row { display: flex; gap: 8px; }
    .jt-btn { flex: 1; border: 1px solid #262d49; background: #1c2238; color: #d7dae8; border-radius: 9px; padding: 8px 10px; font-size: 12.5px; font-weight: 600; cursor: pointer; text-align: center; }
    .jt-btn:hover { background: #262d49; }
    .jt-btn:disabled { opacity: 0.5; cursor: default; }
    .jt-btn.primary { background: linear-gradient(135deg, #ff9a4d, #ff5d8f); color: #1a1326; border: none; }
    .jt-btn.primary:hover { filter: brightness(1.06); }
    .jt-btn.ghost { background: transparent; }
    .jt-btn.small { flex: none; padding: 6px 10px; font-size: 11.5px; }

    .jt-empty, .jt-loading, .jt-error { font-size: 13px; color: #9aa1c3; text-align: center; padding: 30px 10px; }
    .jt-error { color: #ff8fa3; }

    .jt-empty-state {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; height: 100%; min-height: 320px; padding: 24px 12px; gap: 16px;
    }
    .jt-empty-state .jt-empty-icon { font-size: 30px; opacity: 0.7; }
    .jt-empty-state .jt-empty-msg { font-size: 13.5px; color: #d7dae8; line-height: 1.5; max-width: 260px; }
    .jt-empty-state .jt-empty-sub { font-size: 11.5px; color: #6a7196; max-width: 260px; line-height: 1.4; }

    .jt-modal-overlay {
      position: fixed; z-index: 2147483002; background: rgba(17,24,39,0.56); backdrop-filter: blur(6px);
      display: flex; align-items: center; justify-content: center; padding: 18px;
      border-radius: 16px; overflow: hidden; animation: jt-fade .18s ease both;
    }
    .jt-modal-card {
      background: #ffffff; color: #172033; border: 1px solid #e5e9f0; border-radius: 18px; padding: 22px;
      width: 100%; max-width: 318px; box-shadow: 0 22px 52px rgba(28,40,63,0.18);
      position: relative; animation: jt-modal-in .22s ease both;
    }
    .jt-modal-card::before { content: ''; display: block; width: 42px; height: 4px; border-radius: 999px; background: linear-gradient(135deg,#6557f5,#8c7dff); margin-bottom: 14px; }
    .jt-modal-card .jt-modal-close {
      position: absolute; top: 13px; right: 13px; width: 30px; height: 30px; border-radius: 9px;
      background: #f8fafc; border: 1px solid #e5e9f0; font-size: 15px; color: #697386; cursor: pointer; line-height: 1;
      transition: transform .18s ease, background .18s ease, color .18s ease;
    }
    .jt-modal-card .jt-modal-close:hover { transform: translateY(-1px); background: #f1f3f8; color: #172033; }
    .jt-modal-title { font-size: 16px; font-weight: 800; letter-spacing: -.02em; margin: 0 30px 7px 0; }
    .jt-modal-body { font-size: 12.5px; color: #697386; line-height: 1.55; margin-bottom: 17px; }
    .jt-modal-btn-row { display: flex; gap: 9px; }
    .jt-modal-btn {
      flex: 1; border-radius: 12px; padding: 10px 11px; font-size: 12.5px; font-weight: 750;
      cursor: pointer; border: 1px solid #e5e9f0; background: #f8fafc; color: #4e5768;
      transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, background .18s ease;
    }
    .jt-modal-btn.primary { background: linear-gradient(135deg,#6557f5,#8c7dff); border-color: transparent; color: #ffffff; box-shadow: 0 9px 18px rgba(101,87,245,.22); }
    .jt-modal-btn:hover { transform: translateY(-2px); border-color: #cbd3df; box-shadow: 0 8px 16px rgba(28,40,63,.08); }
    .jt-modal-btn:active { transform: translateY(0) scale(.98); }
    .jt-modal-btn.primary:hover { box-shadow: 0 12px 22px rgba(101,87,245,.28); }
    .jt-spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.25); border-top-color: #1a1326; border-radius: 50%; display: inline-block; animation: jt-spin 0.7s linear infinite; margin-right: 6px; vertical-align: -2px; }
    @keyframes jt-spin { to { transform: rotate(360deg); } }
    @keyframes jt-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes jt-modal-in { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }

    .jt-tag-new { font-size: 9.5px; background: #ff9a4d; color: #1a1326; border-radius: 5px; padding: 1px 4px; margin-left: 4px; font-weight: 700; }
    .jt-suggestions { font-size: 11.5px; color: #6a7196; margin-top: 8px; font-style: italic; }
    textarea.jt-cover { width: 100%; min-height: 220px; background: #0c0f1c; border: 1px solid #262d49; border-radius: 8px; color: #eef0fb; padding: 10px; font-size: 12px; line-height: 1.5; resize: vertical; }

    .jt-panel,.jt-header,.jt-footer,.jt-field select,.jt-field input,.jt-btn,.jt-chip{background:white;color:#17251f;border-color:#dce5e1}
    .jt-panel{box-shadow:0 12px 50px #102f2d30;overflow-wrap:anywhere;color-scheme:light}
    .jt-avatar,.jt-brand .dot,.jt-btn.primary{background:#008552;color:white}
    .jt-section{border:0;margin-top:16px;padding:0}
    .jt-section-title{font-size:14px;color:#17251f;text-transform:none;letter-spacing:0;margin-bottom:6px}
    .jt-jobtitle{font-size:20px}
    .jt-match-row{border:1px solid #dce5e1;padding:12px;border-radius:12px}
    .jt-match-copy,.jt-match-copy b,.jt-qual-list li{color:#34433e;font-size:13px;line-height:1.5}
    .jt-qual-list li:before{content:'•';color:#087653}
    .jt-chip{border-radius:30px;padding:4px 9px}
    .jt-chip.matched,.jt-btn:hover,.jt-chip.selectable.checked{background:#e0f6ea;color:#07593e;border-color:#a4d6be}
    .jt-chip[hidden]{display:none}
    #moreSkills{cursor:pointer;background:#f1effd;color:#53469a}
    #heart{flex:0 0 36px;font-size:21px;color:#087653;padding:0}
    #jt-reload{width:100%}
    .jt-body::-webkit-scrollbar-thumb{background:#cedad4}
    .jt-empty-state .jt-empty-msg,.jt-loading,.jt-header button.jt-close:hover{color:#34433e}
    .jt-loading:after{background-image:linear-gradient(110deg,#e6efea 20%,#f8fbfa 47%,#e6efea 70%)}
    @media(prefers-reduced-motion:no-preference){.jt-body>*{animation:jt-fade .14s}.jt-btn{transition:background-color .18s}}

    .jt-header{background:white;color:#15392f;border-bottom:1px solid #dae8e1}
    .jt-brand .dot,.jt-avatar,.jt-btn.primary,.jt-launcher{background:#087655;color:white}
    .jt-panel{background:white;color:#172b26;font-size:14px;border-radius:16px}
    .jt-body{padding:18px}
    .jt-field textarea,textarea.jt-cover{background:#f8fbfa;color:#162c24;border:1px solid #c7d9d0;border-radius:8px;padding:10px}
    .jt-brand .dot{width:28px;height:28px;display:grid;place-items:center}
    .jt-modal-btn.primary{background:#076c50}
    .jt-empty-state .jt-empty-sub{color:#4a615a}
    .jt-btn.primary{font-weight:650}
    .jt-section summary{list-style:revert}
    .jt-jobtitle{letter-spacing:-.5px;font-size:22px}
    .employer,.conditions{color:#14664d;margin:5px 0 12px}
    .coverage-meter{display:grid;place-items:center;width:66px;aspect-ratio:1;background:radial-gradient(white 59%,transparent 61%),conic-gradient(#087655 var(--percent),#dceee6 0);border-radius:50%;font-size:15px;font-weight:750;color:#087655}
    .jt-footer{gap:7px;padding:12px}
    .jt-btn{font-size:12px;padding:9px 5px}
    .jt-btn.primary:hover{background:#065940;color:white}
    .jt-section details{padding:8px 0;border-bottom:1px solid #e4ebe7;font-size:13px;white-space:pre-line;overflow-wrap:anywhere}
    .jt-section summary{cursor:pointer;font-weight:600;color:#12533e}
    #jt-tailor{flex:1.4}
    @media(max-height:530px){.jt-footer{padding:5px}.jt-btn{padding:5px}.jt-header{padding:7px 12px}}
  `;

  function gaugeSvg(percent) {
    
    return `<div class="coverage-meter" style="--percent:${percent}%">${Math.round(percent)}%</div>`;
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  class SKVKPanel {
    constructor() {
      this.host = document.createElement('div');
      this.host.id = 'skvk-assistant-host';
      this.shadow = this.host.attachShadow({ mode: 'closed' });
      const style = document.createElement('style');
      style.textContent = STYLES;
      this.shadow.appendChild(style);
      (document.documentElement || document.body).appendChild(this.host);

      this.launcher = document.createElement('button');
      this.launcher.className = 'jt-launcher';
      this.launcher.textContent = 'SKVK';
      this.launcher.addEventListener('click', () => this.open());
      this.shadow.appendChild(this.launcher);

      this.panel = document.createElement('div');
      this.panel.className = 'jt-panel';
      this.panel.style.display = 'none';
      this.panel.innerHTML = `
        <div class="jt-header">
          <div class="jt-brand"><span class="dot">SK</span> SKVK <span style="font-weight:400;color:#46645a">Assistant</span></div>
          <div class="jt-header-right">
            <div class="jt-profile" style="display:none;">
              <button class="jt-avatar" title="Account"></button>
              <div class="jt-profile-menu">
                <div class="jt-profile-name"></div>
                <div class="jt-profile-email"></div>
                <button class="jt-dashboard-btn">Open SKVK dashboard</button>
                <button class="jt-logout-btn">Log out</button>
              </div>
            </div>
            <button class="jt-close" title="Close">✕</button>
          </div>
        </div>
        <div class="jt-body"></div>
      `;
      this.shadow.appendChild(this.panel);
      this.bodyEl = this.panel.querySelector('.jt-body');
      this.bodyEl.tabIndex=0;
      this.panel.addEventListener('wheel',event=>{
        if(event.ctrlKey)return;
        event.stopPropagation();
        const box=this.bodyEl;
        const inside=event.composedPath().includes(box);
        if(!inside || (event.deltaY<0 && box.scrollTop<=0) || (event.deltaY>0 && box.scrollTop+box.clientHeight>=box.scrollHeight-1)){
          event.preventDefault();
          if(!inside)box.scrollTop+=event.deltaY;
        }
      },{passive:false});
      this.profileEl = this.panel.querySelector('.jt-profile');
      this.panel.querySelector('.jt-close').addEventListener('click', () => this.close());
      this.panel.querySelector('.jt-avatar').addEventListener('click', () => {
        this.panel.querySelector('.jt-profile-menu').classList.toggle('open');
      });

      this.isOpen = false;
      this.destroyed = false;
    }

    open() { this.isOpen = true; this.panel.style.display = 'flex'; this.launcher.style.display = 'none'; }
    // Just hides the panel/launcher — it does NOT remove the host or reset
    // window.__skvkAssistantLoaded. Removing + resetting used to force the
    // background script to re-inject content.js on the next toolbar click,
    // but re-injecting content.js while the page's `window` (and its
    // existing chrome.runtime.onMessage listener from the first injection)
    // is still alive registers a SECOND listener rather than replacing the
    // first — every close/reopen cycle piled on another one. With enough
    // duplicate listeners, a single toolbar click could fire multiple
    // stale handlers at once, each spinning up its own SKVKPanel host, so
    // the page ended up with several overlapping/duplicate panels and the
    // toggle could appear to "not open" or show stale data. Hiding instead
    // of destroying means re-clicking the icon only ever talks to the one
    // listener that's actually been there since the page loaded.
    close() {
      this.isOpen = false;
      // Remove this host AND any stale copies left by an earlier extension
      // build. This is deliberately permanent for the current page until the
      // browser-toolbar icon is clicked again.
      document.querySelectorAll('#skvk-assistant-host').forEach((node) => node.remove());
      this.destroyed = true;
      window.__skvkAssistantPanelDestroyed = true;
    }
    toggle() {
      if (this.destroyed || !this.host.isConnected) return false;
      this.isOpen ? this.close() : this.open();
      return true;
    }

    // Renders the signed-in user's initial as an avatar with a logout menu.
    // Passing null hides it (logged out / login screen).
    setProfile(user, onLogout, onDashboard) {
      if (!user) { this.profileEl.style.display = 'none'; return; }
      this.profileEl.style.display = 'block';
      this.panel.querySelector('.jt-avatar').textContent = (user.name || user.email || '?')[0].toUpperCase();
      this.panel.querySelector('.jt-profile-name').textContent = user.name || 'Signed in';
      this.panel.querySelector('.jt-profile-email').textContent = user.email || '';
      const logoutBtn = this.panel.querySelector('.jt-logout-btn');
      const freshLogoutBtn = logoutBtn.cloneNode(true);
      logoutBtn.replaceWith(freshLogoutBtn);
      freshLogoutBtn.addEventListener('click', () => {
        this.panel.querySelector('.jt-profile-menu').classList.remove('open');
        onLogout();
      });
      const dashboardBtn = this.panel.querySelector('.jt-dashboard-btn');
      const freshDashboardBtn = dashboardBtn.cloneNode(true);
      dashboardBtn.replaceWith(freshDashboardBtn);
      freshDashboardBtn.addEventListener('click', () => {
        this.panel.querySelector('.jt-profile-menu').classList.remove('open');
        if (onDashboard) onDashboard();
      });
    }

    renderLoginForm(onLogin) {
      this.clearFooter();
      this.setBody(`
        <div style="padding-top:8px;">
          <div class="jt-section-title" style="margin-top:0;">Log in to SKVK</div>
          <div class="jt-field"><label>Email</label><input id="jt-login-email" type="email"/></div>
          <div class="jt-field"><label>Password</label><input id="jt-login-password" type="password"/></div>
          <div class="jt-error" id="jt-login-error" style="display:none; padding:6px 0; text-align:left;"></div>
          <button class="jt-btn primary" id="jt-login-submit" style="width:100%; margin-top:6px;">Log in</button>
        </div>
      `);
      const errorEl = this.panel.querySelector('#jt-login-error');
      const submit = () => {
        const email = this.panel.querySelector('#jt-login-email').value.trim();
        const password = this.panel.querySelector('#jt-login-password').value;
        errorEl.style.display = 'none';
        if (!email || !password) {
          errorEl.textContent = 'Enter your email and password.';
          errorEl.style.display = 'block';
          return;
        }
        const btn = this.panel.querySelector('#jt-login-submit');
        btn.disabled = true; btn.textContent = 'Logging in…';
        onLogin(email, password, (message) => {
          btn.disabled = false; btn.textContent = 'Log in';
          errorEl.textContent = message;
          errorEl.style.display = 'block';
        });
      };
      this.panel.querySelector('#jt-login-submit').addEventListener('click', submit);
      this.panel.querySelector('#jt-login-password').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    }

    // Brief, non-blocking toast shown outside the panel (e.g. when the icon
    // is clicked on a page that isn't a job posting). Auto-dismisses itself.
    flashNotice(message) {
      const toast = document.createElement('div');
      toast.className = 'jt-notice-toast';
      toast.textContent = message;
      this.shadow.appendChild(toast);
      setTimeout(() => toast.remove(), 3200);
    }

    setBody(html) {
      this.shadow.querySelector('.jt-modal-overlay')?.remove();
      this.bodyEl.innerHTML = html;
    }

    clearFooter() {
      this.shadow.querySelector('.jt-footer')?.remove();
    }

    renderLoading(message) {
      this.clearFooter();
      this.setBody(`<div class="jt-loading">${esc(message || 'Loading…')}</div>`);
    }

    // Centered "not a job page" state: shown *inside* the open panel (the
    // panel stays open as a docked sidebar until the user explicitly hits
    // the ✕) rather than a self-dismissing toast. A Reload button sits
    // below the message so the user can re-check the page after navigating
    // without having to close/reopen the panel.
    renderEmptyState(message, subMessage, onReload, onManual) {
      this.clearFooter();
      this.setBody(`
        <div class="jt-empty-state">
          <div class="jt-empty-icon">🔍</div>
          <div class="jt-empty-msg">${esc(message)}</div>
          ${subMessage ? `<div class="jt-empty-sub">${esc(subMessage)}</div>` : ''}
          <button class="jt-btn primary" id="jt-empty-manual">Enter manually</button><button class="jt-btn ghost small" id="jt-empty-reload">Reload job details</button>
        </div>
      `);
      this.panel.querySelector('#jt-empty-manual').onclick=onManual;
      this.panel.querySelector('#jt-empty-reload').addEventListener('click', onReload);
    }

    // "Did you apply for this job?" confirmation modal, shown before a
    // reload actually re-parses the page. Mirrors the reference design:
    // white card, centered, ✕ to dismiss, and two explicit choices.
    showReloadConfirm({ onYes, onNo, onDismiss } = {}) {
      const rect = this.panel.getBoundingClientRect();
      const overlay = document.createElement('div');
      overlay.className = 'jt-modal-overlay';
      overlay.style.top = `${rect.top}px`;
      overlay.style.left = `${rect.left}px`;
      overlay.style.width = `${rect.width}px`;
      overlay.style.height = `${rect.height}px`;
      overlay.innerHTML = `
        <div class="jt-modal-card" role="dialog" aria-modal="true" aria-label="Did you apply for this job?">
          <button class="jt-modal-close" title="Close">✕</button>
          <div class="jt-modal-title">Did you apply for this job?</div>
          <div class="jt-modal-body">Yes saves this job as applied in Job Tracker. No reads the current posting again without saving.</div>
          <div class="jt-modal-btn-row">
            <button class="jt-modal-btn" id="jt-modal-no">No, reload</button>
            <button class="jt-modal-btn primary" id="jt-modal-yes">Yes, save</button>
          </div>
        </div>
      `;
      const close = () => {overlay.remove();this.panel.querySelector('#jt-reload')?.focus()};
      overlay.addEventListener('keydown',e=>{
        if(e.key==='Escape'){e.stopPropagation();close()}
        if(e.key==='Tab'){
          const buttons=[...overlay.querySelectorAll('button')];
          e.preventDefault();buttons[(buttons.indexOf(e.target)+(e.shiftKey?2:1))%3].focus();
        }
      });
      overlay.querySelector('.jt-modal-close').addEventListener('click', () => { close(); if (onDismiss) onDismiss(); });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) { close(); if (onDismiss) onDismiss(); } });
      overlay.querySelector('#jt-modal-no').addEventListener('click', () => { close(); if (onNo) onNo(); });
      overlay.querySelector('#jt-modal-yes').addEventListener('click', () => { close(); if (onYes) onYes(); });
      this.shadow.appendChild(overlay);
      overlay.querySelector('#jt-modal-no').focus();
    }

    renderError(message, retryFn, retryLabel) {
      this.clearFooter();
      this.setBody(`
        <div class="jt-error" style="text-align:center">${esc(message)}</div>
        ${retryFn ? `<div style="text-align:center"><button class="jt-btn small" id="jt-retry">${esc(retryLabel || 'Try again')}</button></div>` : ''}
      `);
      if (retryFn) this.panel.querySelector('#jt-retry').addEventListener('click', retryFn);
    }

    // Renders the parsed-job card. `state` carries everything the footer
    // button handlers need (job data, resumes, selected resume, callbacks).
    renderJob(state) {
      const { job, resumes, selectedResumeId, extraSkillsChecked } = state;
      const resume = resumes.find((r) => r._id === selectedResumeId) || resumes[0];
      const report=global.SKVKMatch.compareJob(resume,job);
      const {matched:matchedSkills,missing:missingSkills}=report;
      const totalKeywords = report.skillsFound.length;
      const percent = report.score;

      const skillChips = [
        ...matchedSkills.map((s) => `<span class="jt-chip matched" title="${esc(report.jobSources[s]+" • "+(report.evidence[s].related?"Related evidence":"Resume")+" • "+report.evidence[s].line)}"><span class="check">${report.evidence[s].related?"≈":"✓"}</span>${esc(s)}</span>`),
        ...missingSkills.map((s) => {
          const checked = extraSkillsChecked.has(s);
          return `<button class="jt-chip selectable ${checked ? 'checked' : ''}" title="${esc(report.jobSources[s])}" data-skill="${esc(s)}">${checked ? '<span class="check">✓</span>' : '+'}${esc(s)}</button>`;
        })
      ];
      const list=(heading,items)=>items.length?`<section class="jt-section"><div class="jt-section-title">${heading}</div><ul class="jt-qual-list">${items.map(q=>'<li>'+esc(q)+'</li>').join('')}</ul></section>`:'<section class="jt-section"><div class="jt-section-title">'+heading+'</div><small>No verified excerpts. Expand the posting and reload.</small></section>';
      const qs=job.qualificationPhrases||report.qualificationPhrases;
      this.setBody(`
       <h2 class="jt-jobtitle">${esc(job.title||'Untitled role')}</h2>
       <div class="employer">${[job.company,job.location].filter(Boolean).map(esc).join(' · ')}</div>
       <div class="conditions"><b>Work details</b> · ${esc([job.workMode,job.employmentType].filter(Boolean).join(' · ')||'Not stated')}<br><b>Compensation</b> · ${esc(job.salary||'Not stated')}</div>
       ${resumes.length>1?'<div class="jt-field"><select aria-label="Resume" id="jt-resume-select">'+resumes.map(r=>'<option value="'+esc(r._id)+'" '+(r===resume?'selected':'')+'>'+esc(r.title)+'</option>').join('')+'</select></div>':''}
       <div class="jt-match-row"><div class="jt-match-copy"><div class="jt-section-title">Keyword match</div>
       ${totalKeywords?'<b>'+matchedSkills.length+' out of '+totalKeywords+'</b> core skills matched':'No specific skills detected.'}</div>
       ${totalKeywords?gaugeSvg(percent):''}</div>
       ${totalKeywords?'<div class="jt-section"><div class="jt-section-title">Skills</div><div class="jt-chips">'+skillChips.join('')+(totalKeywords>8?'<button id="moreSkills" class="jt-chip"></button>':'')+'</div></div>':''}
       ${matchedSkills.some(k=>report.evidence[k].related)?'<small>≈ means a related match. Hover to see why.</small>':''}
       ${list('Key highlights',job.highlights||[])}
       ${list('Qualifications',qs)}
       ${missingSkills.length?'<small>+ selects a skill for review. Confirm only skills you have.</small>':''}
       <div id="jt-result-slot"></div>`);
      const more=this.bodyEl.querySelector('#moreSkills');
      if(more){
        const expand=open=>{
          this.bodyEl.querySelectorAll('.jt-chips .jt-chip:not(#moreSkills)').forEach((chip,i)=>chip.hidden=i>=8&&!open);
          more.textContent=open?'Show less':'+'+(totalKeywords-8)+' more';
          more.setAttribute('aria-expanded',String(open));
          more.onclick=()=>{state.onExpand?.(!open);expand(!open)};
        };
        expand(!!state.expanded);
      }
    }

    renderCoverLetter(text) {
      const slot = this.panel.querySelector('#jt-result-slot');
      if (!slot) return;
      slot.innerHTML = `
        <div class="jt-section">
          <div class="jt-section-title">Cover letter draft</div>
          <textarea class="jt-cover" id="jt-cover-text">${esc(text)}</textarea>
          <div class="jt-btn-row" style="margin-top:8px;">
            <button class="jt-btn small" id="jt-copy-cover">Copy</button>
          </div>
        </div>
      `;
    }

    // Shows a Tailor/Cover-letter failure in place, inline with the rest of
    // the job card, instead of a native alert() popup that blocks the page
    // and hides the qualifications/highlights/skills already on screen.
    renderResultError(message, retryFn) {
      const slot = this.panel.querySelector('#jt-result-slot');
      if (!slot) return;
      slot.innerHTML = `
        <div class="jt-section">
          <div class="jt-error" style="padding:14px 4px;text-align:left;">${esc(message)}</div>
          ${retryFn ? '<div style="text-align:center;margin-top:6px;"><button class="jt-btn small" id="jt-result-retry">Try again</button></div>' : ''}
        </div>
      `;
      if (retryFn) this.panel.querySelector('#jt-result-retry')?.addEventListener('click', retryFn);
    }

    renderManualForm(job, onSave) {
      this.clearFooter();
      this.setBody(`
        <div class="jt-section-title" style="margin-top:0;">Enter job details manually</div>
        <div class="jt-field"><label>Job title</label><input id="jt-m-title" value="${esc(job.title)}"/></div>
        <div class="jt-field"><label>Company</label><input id="jt-m-company" value="${esc(job.company)}"/></div>
        <div class="jt-field"><label>Location</label><input id="jt-m-location" value="${esc(job.location)}"/></div>
        <div class="jt-field"><label>Work arrangement</label><input id="jt-m-mode" value="${esc(job.workMode)}"/></div><div class="jt-field"><label>Employment type</label><input id="jt-m-type" value="${esc(job.employmentType)}"/></div>
        <div class="jt-field"><label>Job description</label><textarea style="width:100%;min-height:160px" id="jt-m-desc">${esc(job.description)}</textarea></div><div class="jt-field"><label>Salary</label><input id="jt-m-salary" value="${esc(job.salary)}"/></div>
        <div class="jt-btn-row" style="margin-top:10px;">
          <button class="jt-btn ghost" id="jt-m-cancel">Cancel</button>
          <button class="jt-btn primary" id="jt-m-save">Save</button>
        </div>
      `);
      this.panel.querySelector('#jt-m-cancel').addEventListener('click', () => onSave(null));
      this.panel.querySelector('#jt-m-save').addEventListener('click', () => {
        const desc=this.panel.querySelector('#jt-m-desc');
        if(desc.value.trim().length<30){desc.setCustomValidity('Add at least 30 characters of job details.');desc.reportValidity();desc.oninput=()=>desc.setCustomValidity('');return}
        onSave({
          title: this.panel.querySelector('#jt-m-title').value.trim(),
          company: this.panel.querySelector('#jt-m-company').value.trim(),
          location: this.panel.querySelector('#jt-m-location').value.trim(),
          workMode: this.panel.querySelector('#jt-m-mode').value.trim(),
          employmentType: this.panel.querySelector('#jt-m-type').value.trim(),
          description:this.panel.querySelector('#jt-m-desc').value.trim(),
          salary: this.panel.querySelector('#jt-m-salary').value.trim()
        });
      });
    }

    renderFooter({ onFavorite,favorite,onManual, onMarkApplied, onTailor, onCoverLetter, onReload, applied }) {
      let footer = this.shadow.querySelector('.jt-footer');
      if (!footer) {
        footer = document.createElement('div');
        footer.className = 'jt-footer';
        this.panel.appendChild(footer);
      }
      footer.innerHTML = `
        <div class="jt-btn-row">
          <button class="jt-btn" id="jt-manual">Enter manually</button>
          <button class="jt-btn" id="heart" title="Favorite" aria-pressed="${!!favorite}">${favorite?"♥":"♡"}</button><button class="jt-btn" id="jt-applied" ${applied ? 'disabled' : ''}>${applied ? 'Applied ✓' : 'Mark as applied'}</button>
        </div>
        <div class="jt-btn-row">
          <button class="jt-btn primary" id="jt-tailor">Tailor resume</button>
          <button class="jt-btn" id="jt-cover">Cover letter</button>
        </div>
        <button class="jt-btn ghost small" id="jt-reload" style="align-self:center;">Reload job details</button>
      `;
      footer.querySelector('#heart').onclick=onFavorite;
      footer.querySelector('#jt-manual').addEventListener('click', onManual);
      footer.querySelector('#jt-applied').addEventListener('click', onMarkApplied);
      footer.querySelector('#jt-tailor').addEventListener('click', onTailor);
      footer.querySelector('#jt-cover').addEventListener('click', onCoverLetter);
      footer.querySelector('#jt-reload').addEventListener('click', onReload);
    }

    setButtonBusy(id, busyLabel) {
      const btn = this.panel.querySelector(`#${id}`);
      if (!btn) return;
      btn.dataset.originalText = btn.dataset.originalText || btn.textContent;
      btn.disabled = true;
      btn.innerHTML = `<span class="jt-spinner"></span>${busyLabel}`;
    }

    resetButton(id) {
      const btn = this.panel.querySelector(`#${id}`);
      if (!btn) return;
      btn.disabled = false;
      btn.textContent = btn.dataset.originalText || btn.textContent;
    }
  }

  global.SKVKPanelUI = { SKVKPanel };
})(typeof window !== 'undefined' ? window : globalThis);