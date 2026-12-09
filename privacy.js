(() => {
  'use strict';
  // Embedded and standalone customer forms use their own, company-specific consent flow.
  if (window.parent !== window || new URLSearchParams(location.search).get('mode') === 'book') return;

  const container = document.currentScript?.dataset.gtm;
  const key = 'ab-cookie-choice-v1';
  let choice = null, loaded = false, panel, returnFocus;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved?.version === 1 && Date.now() - saved.at < 180 * 86400000) {
      choice = { statistics: saved.statistics === true, marketing: saved.marketing === true };
    }
  } catch {}

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const flags = c => ({
    analytics_storage: c?.statistics ? 'granted' : 'denied',
    ad_storage: c?.marketing ? 'granted' : 'denied',
    ad_user_data: c?.marketing ? 'granted' : 'denied',
    ad_personalization: c?.marketing ? 'granted' : 'denied'
  });
  window.gtag('consent', 'default', flags(null));
  window.gtag('set', 'ads_data_redaction', true);

  function apply(c) {
    window.gtag('consent', 'update', flags(c));
    window.afspraakboekenConsent = c || { statistics: false, marketing: false };
    window.dispatchEvent(new CustomEvent('afspraakboeken:consent', { detail: window.afspraakboekenConsent }));
    if (!loaded && container && c && (c.statistics || c.marketing)) {
      loaded = true;
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(container);
      document.head.append(script);
    }
  }

  function save(c) {
    const revoked = loaded && ((choice?.statistics && !c.statistics) || (choice?.marketing && !c.marketing));
    choice = c;
    try { localStorage.setItem(key, JSON.stringify({ ...c, version: 1, at: Date.now() })); } catch {}
    apply(c);
    const restoreFocus = panel.contains(document.activeElement) && returnFocus?.isConnected;
    panel.hidden = true;
    if (restoreFocus) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    if (revoked) {
      for (const item of document.cookie.split(';')) {
        const name = item.split('=')[0].trim();
        if (/^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/.test(name)) {
          for (const domain of ['', location.hostname, '.afspraakboeken.be']) {
            document.cookie = name + '=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (domain ? '; domain=' + domain : '');
          }
        }
      }
      location.reload();
    }
  }

  function open({ focus = true, opener = document.activeElement } = {}) {
    if (!panel) {
      // A regular region keeps the rest of the website interactive and scrollable.
      panel = document.createElement('section');
      panel.className = 'ab-privacy-panel';
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', 'ab-privacy-title');
      panel.innerHTML = `
        <h2 id="ab-privacy-title" tabindex="-1">Cookies op deze website</h2>
        <p>Noodzakelijke cookies houden de website werkend. Jij kiest of we ook bezoekstatistieken en marketingcookies mogen gebruiken.</p>
        <div class="ab-privacy-options">
          <label><input type="checkbox" data-statistics> Statistieken</label>
          <label><input type="checkbox" data-marketing> Marketing</label>
        </div>
        <div class="ab-privacy-actions">
          <button type="button" class="ab-privacy-accept" data-accept>Alles toestaan</button>
          <button type="button" data-reject>Alles weigeren</button>
          <button type="button" data-save>Keuze bewaren</button>
        </div>
        <a class="ab-privacy-policy" href="https://afspraakboeken.be/cookiebeleid/">Lees ons cookiebeleid</a>`;
      document.body.append(panel);
      panel.querySelector('[data-reject]').onclick = () => save({ statistics: false, marketing: false });
      panel.querySelector('[data-save]').onclick = () => save({
        statistics: panel.querySelector('[data-statistics]').checked,
        marketing: panel.querySelector('[data-marketing]').checked
      });
      panel.querySelector('[data-accept]').onclick = () => save({ statistics: true, marketing: true });
    }
    panel.querySelector('[data-statistics]').checked = choice?.statistics === true;
    panel.querySelector('[data-marketing]').checked = choice?.marketing === true;
    if (!panel.contains(opener)) returnFocus = focus ? opener : null;
    panel.hidden = false;
    if (focus) panel.querySelector('h2').focus({ preventScroll: true });
  }

  window.AfspraakboekenPrivacy = { open };
  apply(choice);

  function ready() {
    const style = document.createElement('style');
    style.textContent = `
      .ab-privacy-panel{box-sizing:border-box;position:fixed;inset:auto 20px calc(20px + env(safe-area-inset-bottom)) auto;z-index:50;width:min(380px,calc(100% - 40px));max-height:calc(100dvh - 40px - env(safe-area-inset-bottom));overflow-y:auto;border:1px solid #d5e4df;border-radius:16px;padding:22px;background:#fff;color:#264653;box-shadow:0 12px 40px #2646531c;font:14px/1.55 'DM Sans',Arial,sans-serif;text-align:left}
      .ab-privacy-panel[hidden]{display:none}
      .ab-privacy-panel *{box-sizing:border-box}
      .ab-privacy-panel h2{margin:0 0 9px;color:#264653;font:700 18px/1.3 'Manrope',Arial,sans-serif;letter-spacing:-.3px}
      .ab-privacy-panel h2:focus{outline:none}
      .ab-privacy-panel p{margin:0;color:#526a76;font-size:14px;line-height:1.55}
      .ab-privacy-panel .ab-privacy-options{display:flex;gap:12px 22px;flex-wrap:wrap;margin:12px 0}
      .ab-privacy-panel label{display:flex;align-items:center;gap:7px;min-height:32px;margin:0;font-size:13px;font-weight:500;cursor:pointer}
      .ab-privacy-panel input{width:16px;height:16px;margin:0;accent-color:#176d65;flex-shrink:0;cursor:pointer}
      .ab-privacy-panel .ab-privacy-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}
      .ab-privacy-panel button{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:9px 10px;border:1px solid #d4e1dd;border-radius:9px;background:#fff;color:#264653;box-shadow:0 2px 5px #26465308;font:500 13px/1.35 'DM Sans',Arial,sans-serif;cursor:pointer;transition:background .15s,border-color .15s}
      .ab-privacy-panel button:hover{background:#f0f7f4;border-color:#a9c7bc}
      .ab-privacy-panel .ab-privacy-accept{grid-column:1/-1;min-height:44px;background:#e9c46a;border-color:#e9c46a;font-size:14px;font-weight:700;box-shadow:none}
      .ab-privacy-panel .ab-privacy-accept:hover{background:#f0d28a;border-color:#f0d28a}
      .ab-privacy-panel .ab-privacy-policy{display:inline-block;padding-block:4px;color:#17675f;font-size:12px;text-decoration:underline;text-underline-offset:3px}
      .ab-privacy-panel :is(button,input,a):focus-visible{outline:2px solid #176d65;outline-offset:3px}
      .ab-cookie-settings{font:inherit;color:#264653;background:#f8fafb;border:1px solid #ccdce0;border-radius:8px;padding:7px 12px;cursor:pointer}
      @media(max-width:480px){.ab-privacy-panel{inset:auto 12px calc(12px + env(safe-area-inset-bottom)) auto;width:calc(100% - 24px);max-width:380px;max-height:calc(100dvh - 24px - env(safe-area-inset-bottom));padding:18px;border-radius:14px}}
      @media(prefers-reduced-motion:reduce){.ab-privacy-panel button{transition:none}}
    `;
    document.head.append(style);
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-cookie-settings]');
      if (trigger) {
        event.preventDefault();
        open({ opener: trigger });
      }
    });
    if (!document.querySelector('[data-cookie-settings]')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ab-cookie-settings';
      button.dataset.cookieSettings = '';
      button.textContent = 'Cookie-instellingen';
      document.body.append(button);
    }
    if (!choice) open({ focus: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();
})();
