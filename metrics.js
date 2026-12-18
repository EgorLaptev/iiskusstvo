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
  const builtIn = new Set(['catalog_view', 'filters_apply', 'catalog_search', 'artwork_open', 'cart_add', 'cart_check', 'checkout_start']);
  const catalogTypes = new Set(['all','seating','tables','storage','lighting','mirrors','sculptures','vases','decor']);
  const catalogAuthors = new Set(['all','gpt-image']);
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
    if (!metrica) return;
    if (name === 'filters_apply') {
      try { window.ym(counter, 'params', {lab3_catalog:{filter:{[properties.dimension]:properties.value}}}); } catch {}
    } else if (name === 'catalog_search') {
      try { window.ym(counter, 'params', {lab3_catalog:{search:{[properties.query_label]:String(properties.result_count)}}}); } catch {}
    } else if (goals.has(name)) {
      const params = {scenario:version};
      if (name==='scenario_success') params.success_rule='contains_ladder';
      if (name === 'catalog_view' && ['interior', 'sculptures', 'paintings'].includes(properties.section)) params.section = properties.section;
      if (name === 'artwork_open') {
        if (/^[IPS]\d{2,3}$/.test(properties.artwork_id)) params.artwork_id=properties.artwork_id;
        const prior=run.events.filter(e=>(e.event==='filters_apply' && (e.dimension==='type'||e.dimension==='author'))||e.event==='catalog_search');
        const priorFilter=prior.slice().reverse().find(e=>e.event==='filters_apply' && e.dimension==='type' && catalogTypes.has(e.value));
        const first=prior[0]?.event;
        params.catalog_path=first==='filters_apply'
          ? (prior.some(e=>e.event==='catalog_search')?'filter_then_search':'filter')
          : first==='catalog_search'?(prior.some(e=>e.event==='filters_apply')?'search_then_filter':'search'):'neither';
        if(priorFilter)params.last_type_filter=priorFilter.value;
      }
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
      if (!enabled || !run || run.finished || !builtIn.has(name)) return;
      if (name==='filters_apply') {
        const {dimension,value}=p||{};
        if ((dimension==='type' && catalogTypes.has(value)) || (dimension==='author' && catalogAuthors.has(value))) emit(name,{dimension,value});
      } else if (name==='catalog_search') {
        if (typeof p?.query_label==='string' && /^[а-я ]{2,48}$/.test(p.query_label) && Number.isInteger(p.result_count) && p.result_count>=0 && p.result_count<=1000) {
          emit(name,{query_label:p.query_label,result_count:p.result_count});
        }
      } else emit(name,p);
    },
    finish(items,total) {
      if (!enabled || !run || run.finished) return;
      const item = items.length===1 ? items[0] : null;
      const target = items.find(row=>row?.type==='interior' && row.id==='I27');
      emit('purchase_demo',{items:items.length,total_rub:total,...(item ? {artwork_id:item.id} : {})});
      if (target) emit('scenario_success',{artwork_id:target.id,total_rub:total});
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
