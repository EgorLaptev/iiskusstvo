(() => {
  'use strict';
  const enabled = true; // The task starts on the public landing page; no special study URL.
  // Production visits are counted; manual QA can explicitly opt out.
  const prod = (location.hostname === 'egorlaptev.github.io' && location.pathname.startsWith('/iiskusstvo/'))
    || location.hostname === 'sobranie-gallery-lab.largeoatmeal8.chatgpt.site';
  const metrica = prod && new URLSearchParams(location.search).get('qa') !== '1';
  const counter = 115183147;
  const reportUrl = new URL(location.pathname, location.origin);
  // One common Telegram share link, never an agent/QA label.
  if (new URLSearchParams(location.search).get('utm_source') === 'telegram') {
    reportUrl.searchParams.set('utm_source', 'telegram');
  }
  const goals = new Map([
    ['scenario_start', 'lab3_scenario_start'],
    ['catalog_view', 'lab3_category_view'],
    ['artwork_open', 'lab3_product_open'],
    ['cart_add', 'lab3_cart_add'],
    ['cart_check', 'lab3_cart_open'],
    ['checkout_start', 'lab3_checkout_start'],
    ['scenario_success', 'lab3_scenario_success'],
    ['receipt_link', 'lab3_receipt_link']
  ]);
  if (metrica) {
    window.ym = window.ym || function () { (window.ym.a ||= []).push(arguments); };
    window.ym.l = Date.now();
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    document.head.appendChild(tag);
    window.ym(counter, 'init', {
      webvisor:false, clickmap:false, trackLinks:false, accurateTrackBounce:false, ecommerce:false,
      url: reportUrl.href
    });
  }
  const key = 'sobranie.lab3-ladder.attempt.v1';
  const version = 'lab3-ladder-v1';
  const builtIn = new Set(['catalog_view', 'filters_apply', 'artwork_open', 'cart_add', 'cart_check', 'checkout_start']);
  let run = null;
  if (enabled) {
    try {
      const probe = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (probe && probe.version === version && /^[a-f0-9]{24}$/.test(probe.id) && Number.isFinite(probe.startedAt) && Array.isArray(probe.events)) run = probe;
    } catch { /* ephemeral fallback; never sends to a service */ }
  }
  const persist = () => {
    try { if (enabled && run) sessionStorage.setItem(key, JSON.stringify(run)); } catch {}
  };
  function elapsed() {
    return Math.max(run.events.at(-1)?.elapsed_ms ?? 0, Math.max(0, Date.now() - run.startedAt));
  }
  function emit(name, properties={}) {
    run.events.push({
      event:name, attempt_id:run.id, seq:run.events.length+1, elapsed_ms:elapsed(), ...properties
    });
    persist();
    if (metrica && goals.has(name)) {
      const params = {scenario:version};
      if (name === 'catalog_view' && ['interior', 'sculptures', 'paintings'].includes(properties.section)) params.section = properties.section;
      try { window.ym(counter, 'reachGoal', goals.get(name), params); } catch {}
    }
  }
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2,'0')).join('');
  const attempt = {
    enabled,
    active: () => Boolean(run && !run.finished),
    started: () => Boolean(run),
    start() {
      if (!enabled || run) return;
      run = {version,id:id(),startedAt:Date.now(),finished:false,events:[]};
      emit('scenario_start');
    },
    signal(name, p) {
      if (enabled && run && !run.finished && builtIn.has(name)) emit(name,p);
    },
    finish(items,total) {
      if (!enabled || !run || run.finished) return;
      const item = items.length===1 ? items[0] : null;
      const matching = Boolean(item && item.type==='interior' && item.id==='I27');
      emit('purchase_demo',{items:items.length,total_rub:total,...(item ? {artwork_id:item.id} : {})});
      if (matching) emit('scenario_success',{artwork_id:item.id,total_rub:total});
      run.finished = true;
      persist();
    },
    receiptClick() {
      if (enabled && run) emit('receipt_link');
    },
    snapshot() {
      if (!enabled || !run) return null;
      return JSON.parse(JSON.stringify({version,attempt_id:run.id,finished:run.finished,events:run.events}));
    }
  };
  window.sobranieLab = Object.freeze(attempt);
})();
