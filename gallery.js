(() => {
'use strict';
const main=document.querySelector('main'), lab=window.sobranieLab;
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n.toLocaleString('ru-RU')+' ₽';
const specs={P02:[50,70],P21:[63,72],P03:[70,80],P04:[72,45],P08:[45,45]};
const qualifying={P12:[32,39,7400],P19:[39,45,8800],P28:[40,45,9000]};
const styles={
 'Импрессионизм':'P02 P04 P05 P11 P12 P13 P14 P15 P16 P19 P22 P24 P27 P30',
 'Реализм':'P07 P08 P17 P21 P25 P26 P29',
 'Экспрессионизм':'P06 P09 P20',
 'Абстракционизм':'P03 P10 P18 P23 P28',
 'Биоморфизм':'S01 S02 S05 S08 S09 S12 S13 S14 S15 S16',
 'Геометрическая абстракция':'S03 S04 S06 S07 S11 S17 S19',
 'Минимализм':'S10 S18',
 'Фигуративизм':'S20'
};
for(const [index,w] of works.entries()){
  if(w.type==='interior')continue;
  const i=index+1; // Preserve original catalog dimensions after removing the first work.
  w.style=Object.keys(styles).find(k=>styles[k].split(' ').includes(w.id));
  w.author='GPT Image';
  w.type=w.id[0]==='P'?'paintings':'sculptures';
  [w.w,w.h]=specs[w.id]||[w.type==='paintings'?41+i%41:25+i%26,32+i%39];
  if(qualifying[w.id])[w.w,w.h,w.price]=qualifying[w.id];
  if(w.type==='sculptures')w.d=9+i%22;
}
const hiddenWorks=new Set(["S04", "S07", "S09", "S06", "S10", "S17", "S18"]);
const availableWorks=works.filter(w=>!hiddenWorks.has(w.id));
const byId=new Map(availableWorks.map(w=>[w.id,w]));
const homeSection='interior';
const catalogRoutes=['interior'];
const filters=[
 ['all','Все'],['seating','Диваны и стулья'],['tables','Столы и консоли'],
 ['storage','Хранение'],['lighting','Свет'],['mirrors','Зеркала'],
 ['sculptures','Скульптуры'],['vases','Вазы'],['decor','Декор']
];
function groupOf(w){
 const k=w.kind.toLowerCase();
 if(/ваз/u.test(k))return 'vases';
 if(w.type==='sculptures')return 'sculptures';
 if(/зеркало/u.test(k))return 'mirrors';
 if(/торшер|светильник|лампа/u.test(k))return 'lighting';
 if(/кресло|диван|стул|табурет|пуф|кушетка|скамья|шезлонг/u.test(k))return 'seating';
 if(/стол|консоль|тележка/u.test(k))return 'tables';
 if(/шкаф|буфет|стеллаж|тумба|комод|витрина|вешалка|журнальница/u.test(k))return 'storage';
 return 'decor';
}
const visibleWorks=availableWorks.filter(w=>w.type==='interior'||w.type==='sculptures');
const present=new Set(visibleWorks.map(groupOf));
const picks=['I01','I21','I13','I07','I23','I03'];
const modelLabel='GPT Image 2.6 Sunburst';
const authorFilterFor=w=>w.author==='GPT Image'?'gpt-image':'';
const urlFilters=new URLSearchParams(location.search);
const readType=value=>present.has(value)?value:'all';
const readAuthor=value=>value==='gpt-image'?value:'all';
let catalogFilter=readType(urlFilters.get('type')), authorFilter=readAuthor(urlFilters.get('author'));
function writeFilterUrl(hash=location.hash){
 const url=new URL(location.href);
 const set=(key,value)=>{if(value==='all')url.searchParams.delete(key);else url.searchParams.set(key,value);};
 set('type',catalogFilter);set('author',authorFilter);
 url.hash=hash;
 if(url.href!==location.href)history.replaceState(history.state,'',url);
}
const key='sobranie.cart.v1', receiptKey='sobranie.receipt.v1';
let cart=new Set(), section=homeSection, view=homeSection, observer, current=[], shown=0, product=null, receipt=null, pendingRecipient=null;
let lastCatalog={ paint:0, sculpt:0 };
try{cart=new Set(JSON.parse(sessionStorage.getItem(key)||'[]').filter(id=>byId.has(id)));}catch{}
const sync=()=>{try{sessionStorage.setItem(key,JSON.stringify([...cart]));}catch{}document.querySelector('#count').textContent=cart.size;};
const items=()=>[...cart].map(id=>byId.get(id));
const total=()=>items().reduce((n,w)=>n+w.price,0);
const route=()=>{
  const hash=location.hash.slice(1);
  return !hash||hash==='paintings'||hash==='sculptures'?homeSection:hash;
};
function go(s){if(route()===s)render();else location.hash=s;}
try{receipt=JSON.parse(sessionStorage.getItem(receiptKey)||'null');}catch{}
const msg=s=>{document.querySelector('#announce').textContent=s;};
const cap=(w,link)=>`<div class="caption"><div><h2 title="${esc(w.title)}">${link?`<a href="#work/${w.id}">${esc(w.title)}</a>`:esc(w.title)}</h2><p class="medium" title="${esc(w.medium)}">${esc(w.kind)} · ${esc(w.medium)}</p></div><p class="price">${money(w.price)}</p></div>`;
const loader=document.querySelector('#art-loader');
const finishLoading=()=>loader.classList.add('finished');
setTimeout(finishLoading,3500);
window.addEventListener('hashchange',finishLoading,{once:true});
let mediaObserver;
const visibleObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
   visibleObserver.unobserve(entry.target);
   entry.target.classList.add('ready');
 }
},{threshold:0.08}):null;
function fetchSharp(node){
 const id=node.dataset.media, [w,h,sizes]=imageData[id], full='assets/'+id+'.webp';
 const sharp=new Image();sharp.className='sharp';sharp.alt='';sharp.setAttribute('aria-hidden','true');sharp.decoding='async';
 const reveal=()=>{
   if(!sharp.naturalWidth||!node.isConnected)return;
   node.append(sharp);finishLoading();
   if(visibleObserver&&node.dataset.mode==='card')visibleObserver.observe(node);
   else node.classList.add('ready');
 };
 sharp.onerror=()=>{if(node.dataset.mode==='detail'&&sharp.getAttribute('src')!==full){sharp.src=full;return;}finishLoading();};
 sharp.onload=()=>sharp.decode().then(reveal,reveal);
 if(node.dataset.mode==='zoom'){sharp.src=full;return;}
 const width=Math.max(1,Math.ceil(node.getBoundingClientRect().width));
 const dpr=Math.max(1,window.devicePixelRatio||1);
 const cap=node.dataset.mode==='detail'?1.8:1.5;
 const wideDetail=node.dataset.mode==='detail'&&window.matchMedia('(min-width:981px)').matches;
 const desired=width*(wideDetail?Math.min(2,Math.max(1.35,dpr)):Math.min(dpr,cap));
 const candidate=sizes.find(n=>n>=desired)||sizes.at(-1);
 sharp.src='assets/render-v3/'+id+'-'+candidate+'.webp';
}
function watch(root){
 if('IntersectionObserver' in window&&!mediaObserver)mediaObserver=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){mediaObserver.unobserve(e.target);fetchSharp(e.target);}
 },{rootMargin:'150px'});
 for(const el of root.querySelectorAll('[data-media]:not([data-watch])')){
   el.dataset.watch='1';
   if(mediaObserver&&el.dataset.mode!=='zoom')mediaObserver.observe(el);else fetchSharp(el);
 }
}
const img=(v,mode='card')=>{
 const [x,y,,tiny]=imageData[v.id];
 return `<span class="media" role="img" aria-label="${esc(v.title)}" style="--art-ratio:${x}/${y}" data-media="${v.id}" data-mode="${mode}"><img class="placeholder" aria-hidden="true" alt="" width="${x}" height="${y}" src="data:image/webp;base64,${tiny}"></span>`;
};

let nextWork='';
main.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
  const link=e.target.closest('a');
  if(!link)return;
  if(link.hash.startsWith('#work/')&&link.hash!==location.hash)nextWork=link.hash;
  if(link.classList.contains('back')&&view.startsWith('work/')&&history.state?.galleryBack){
    e.preventDefault();
    history.back();
  }
});
const br=(target=section)=>`<a class="back" href="#${target}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5"/></svg>Назад</a>`;
const workCard=w=>`<article><a class="work-link art" href="#work/${w.id}" aria-label="Открыть работу «${esc(w.title)}»">${img(w)}</a>${cap(w,true)}</article>`;
function batch(){
  const target=document.querySelector('#gallery');
  if(!target)return;
  target.insertAdjacentHTML('beforeend',current.slice(shown,shown+12).map(workCard).join(''));
  watch(target);shown=Math.min(shown+12,current.length);
  if(shown>=current.length){observer?.disconnect();const b=document.querySelector('#load');if(b)b.hidden=true;}
}
const searchIcon='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="5.25"/><path d="m12.25 12.25 3.75 3.75"/></svg>';
let catalogQuery='', catalogSearchOpen=false, searchTimer, lastSearchKey='';
const searchKey=value=>value.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
// Report only normalized words from the public catalog or generic search aliases, never arbitrary input.
const analyticsWords=new Set([
  ...visibleWorks.flatMap(w=>searchKey(w.title+' '+w.kind+' '+w.medium).match(/[а-я]{2,}/g)||[]),
  'лестницы','лестницу','лесенка','лесенку','стремянка','перекладины','крючки',
  'вешалку','вешалки','вешало','одежды','прихожая','прихожей','прихожую','стойка','напольная','напольную'
]);
function analyticsQuery(query){
  const words=query.split(/\s+/);
  return words.length<=5 && query.length<=48 && words.every(word=>analyticsWords.has(word))
    ? words.join(' ') : 'другой запрос';
}

function logCatalogSearch(){
  window.clearTimeout(searchTimer);
  const query=searchKey(catalogQuery);
  if(!query||query===lastSearchKey)return;
  lastSearchKey=query;
  lab.signal('catalog_search',{query_label:analyticsQuery(query),result_count:current.length});
}
function catalogResults(){
  const target=main.querySelector('#gallery');
  if(!target)return;
  observer?.disconnect();observer=null;
  mediaObserver?.disconnect();visibleObserver?.disconnect();
  const terms=searchKey(catalogQuery).split(/\s+/).filter(Boolean);
  const base=visibleWorks.filter(w=>(catalogFilter==='all'||groupOf(w)===catalogFilter)
    &&(authorFilter==='all'||authorFilterFor(w)===authorFilter)
    &&terms.every(term=>searchKey(w.title+' '+w.kind+' '+w.medium).includes(term)));
  const preferred=picks.filter(id=>base.some(w=>w.id===id));
  current=[...preferred.map(id=>byId.get(id)),...base.filter(w=>!preferred.includes(w.id))];
  target.innerHTML='';
  main.querySelector('#catalog-empty').hidden=current.length>0;
  shown=0;
  if('IntersectionObserver' in window)observer=new IntersectionObserver(list=>{if(list.some(e=>e.isIntersecting))batch();},{rootMargin:'320px'});
  batch();
  if(shown<current.length){if(observer)observer.observe(main.querySelector('#more'));else main.querySelector('#load').hidden=false;}
}
function catalog(){
  const options=filters.filter(([key])=>key==='all'||present.has(key))
    .map(([key,label])=>[key,key==='all'?'Все типы':label]);
  const select=(label,key,items,selected)=>{
    const value=items.find(([v])=>v===selected)?.[1]||items[0][1];
    const visible=`<span class="catalog-value" aria-hidden="true">${esc(value)}</span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="m3.5 6 4.5 4.5L12.5 6" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return `<label class="catalog-field">${visible}<select aria-label="${esc(label)}" data-catalog-dropdown="${key}">${items.map(([v,name])=>`<option value="${v}" ${v===selected?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`;
  };
  const controls=`<div class="catalog-filter" role="group" aria-label="Фильтры каталога">${select('Тип','type',options,catalogFilter)}${select('Авторство','author',[['all','Все авторы'],['gpt-image',modelLabel]],authorFilter)}</div>`;
  const search=`<button type="button" class="catalog-search-open" data-cat-search="open" aria-label="Открыть поиск" aria-expanded="${catalogSearchOpen}" aria-controls="catalog-search-form">${searchIcon}</button><form id="catalog-search-form" class="catalog-search" role="search" aria-label="Поиск по каталогу">${searchIcon}<input type="search" id="catalog-search-input" aria-label="Поиск по каталогу" placeholder="Поиск по каталогу" value="${esc(catalogQuery)}" autocomplete="off"><button type="button" class="catalog-search-close" data-cat-search="close" aria-label="Закрыть поиск"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg></button></form>`;
  main.innerHTML=`<div class="catalog-toolbar${catalogSearchOpen?' search-expanded':''}">${controls}${search}</div>`+'<div id="gallery" class="gallery"></div><p id="catalog-empty" class="empty-note" hidden>Ничего не найдено</p><div id="more" aria-hidden="true"></div><button hidden id="load" class="button secondary" data-act="load">Показать ещё</button>';
  if(section===homeSection)main.insertAdjacentHTML('afterbegin','<section class="lab" aria-label="Пользовательское задание"><strong>Пользовательское задание</strong><p>Представьте, что вам нужна вешалка в прихожую, которая выглядит как лестница. Оформите на нее заказ.</p></section>');
  catalogResults();
}
function toggleCatalogSearch(open){
  const toolbar=main.querySelector('.catalog-toolbar');
  const field=main.querySelector('#catalog-search-input');
  if(!toolbar||!field)return;
  catalogSearchOpen=open;
  toolbar.classList.toggle('search-expanded',open);
  const trigger=toolbar.querySelector('.catalog-search-open');
  trigger.setAttribute('aria-expanded',String(open));
  if(open)field.focus({preventScroll:true});
  else{
    logCatalogSearch();lastSearchKey='';
    if(catalogQuery){catalogQuery='';field.value='';catalogResults();}
    trigger.focus({preventScroll:true});
  }
}
main.addEventListener('input',e=>{
  if(e.target.id!=='catalog-search-input')return;
  catalogQuery=e.target.value;
  catalogResults();
  msg('Товаров в каталоге: '+current.length);
  window.clearTimeout(searchTimer);
  if(!searchKey(catalogQuery)){lastSearchKey='';return;}
  if(!e.isComposing)searchTimer=window.setTimeout(logCatalogSearch,600);
});
main.addEventListener('compositionend',e=>{
  if(e.target.id==='catalog-search-input'){window.clearTimeout(searchTimer);searchTimer=window.setTimeout(logCatalogSearch,600);}
});
main.addEventListener('submit',e=>{if(e.target.id==='catalog-search-form'){e.preventDefault();logCatalogSearch();}});

function related(w){
  const score=v=>2*Number(v.style===w.style)+Number(v.medium===w.medium);
  const matches=availableWorks.filter(v=>v.id!==w.id&&v.type===w.type)
    .sort((a,b)=>score(b)-score(a)||Math.abs(a.price-w.price)-Math.abs(b.price-w.price))
    .slice(0,4);
  return matches.length?`<section class="related" aria-labelledby="related-title"><h2 id="related-title">Похожие работы</h2><div class="gallery">${matches.map(workCard).join('')}</div></section>`:'';
}
function workActions(w){
  return cart.has(w.id)
    ? '<a class="button secondary" href="#cart">В корзине</a><button type="button" class="text-button" data-act="remove-work">Убрать из корзины</button>'
    : '<button type="button" class="button" data-act="add">Добавить в корзину</button>';
}
function detail(w){
  if(!w){main.innerHTML=br()+'<h1 class="heading">Работа не найдена</h1>';return;}
  const description=typeof productDescriptions==='undefined'?null:productDescriptions[w.id];
  main.innerHTML=`${br()}<article class="detail"><div class="product-image">${img(w,'detail')}</div><div><p class="small">${esc(w.kind)}</p><h1 class="heading">${esc(w.title)}</h1>${description?`<p class="product-description">${esc(description)}</p>`:''}<dl class="facts"><dt>Техника</dt><dd>${esc(w.medium)}</dd><dt>Размеры</dt><dd>${w.w} × ${w.h}${w.d?' × '+w.d:''} см <span class="small">(${w.d?'Ш × В × Г':'Ш × В'})</span></dd></dl><p class="small">Создано для учебной галереи</p><p class="detail-price">${money(w.price)}</p><div class="group" id="work-actions">${workActions(w)}</div></div></article>${related(w)}`;
}
function basket(){
  main.innerHTML=`<section class="basket"><h1>Корзина</h1>${cart.size?`<div class="cart-grid"><div>${items().map(w=>`<div class="cart-item">${img(w)}<div><a href="#work/${w.id}"><strong>${esc(w.title)}</strong></a><span class="small">${money(w.price)}</span></div><button class="text-button" data-remove="${w.id}" aria-label="Удалить «${esc(w.title)}»">Удалить</button></div>`).join('')}</div><div class="summary"><p class="detail-price">Итого <strong>${money(total())}</strong></p><p class="small">Учебная покупка без оплаты и отправки.</p><a class="button" href="#checkout">Перейти к оформлению</a></div></div>`:`<p class="empty-note">Здесь пока нет работ.</p>`}</section>`;
}
const demoAddresses = [
  {address:'Набережная, 12', x:23, y:35},
  {address:'Садовая улица, 8', x:50, y:65},
  {address:'Площадь Мастерских, 3', x:81, y:37}
];
function demoMap(){
  const pins=demoAddresses.map(({address,x,y},i)=>`<button class="delivery-pin" type="button" data-address-pin="${i}" style="--pin-x:${x}%;--pin-y:${y}%" aria-label="${esc(address)}" aria-pressed="false" title="${esc(address)}"><span aria-hidden="true">${i+1}</span></button>`).join('');
  return `<div class="delivery-map" role="group" aria-label="Демонстрационная карта">
    <svg viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path fill="#f3f0e9" d="M0 0h400v180H0z"/>
      <path fill="#dbe8e6" d="M0 0h53c20 37 15 73-3 100C35 123 31 149 42 180H0z"/>
      <path fill="#dfe8d8" d="M119 86h55v47h-55zM290 93h57v42h-57zM257 15h43v30h-43z"/>
      <path fill="none" stroke="#dedbd1" stroke-width="2" d="M75 26h326M60 152h340M139 0v180M230 0v180M365 0v180"/>
      <path fill="none" stroke="#fff" stroke-width="7" d="M83 0q20 63-14 120-17 33-10 60M91 58h309M75 112h325M190 0v180M275 0v180M321 0v180"/>
      <path fill="none" stroke="#fff" stroke-width="4" d="M0 121h68M112 0v180M60 170h340"/>
    </svg>
    ${pins}
  </div>`;
}
function refreshAddress(form){
  const address=form.querySelector('#checkout-address');
  if(!address) return;
  const delivery=form.elements.namedItem('fulfillment').value==='delivery';
  form.querySelector('#delivery-fields').hidden=!delivery;
  address.disabled=!delivery;
  address.required=delivery;
  address.setCustomValidity(delivery && address.value && !address.value.trim() ? 'Укажите адрес доставки.' : '');
  const cleaned=address.value.trim().toLocaleLowerCase('ru');
  for(const pin of form.querySelectorAll('[data-address-pin]')){
    const match=delivery && cleaned===demoAddresses[Number(pin.dataset.addressPin)].address.toLocaleLowerCase('ru');
    pin.setAttribute('aria-pressed',String(match));
  }
}
function checkout(){
  if(!cart.size){
    main.innerHTML=`<section class="order-state"><h1>Корзина пуста</h1><p>Выберите работы для оформления покупки.</p><a class="button" href="#${homeSection}">В каталог</a></section>`;
    return;
  }
  const rows=items().map(w=>`<li>
    <a class="order-name" href="#work/${w.id}">${esc(w.title)}</a>
    <strong>${money(w.price)}</strong>
  </li>`).join('');
  main.innerHTML=`<section class="order">
    ${br('cart')}
    <h1>Оформление покупки</h1>
    <form class="order-grid" id="checkout-form" autocomplete="off">
      <label class="order-name-field">Имя
        <input type="text" name="name" required maxlength="100" autocomplete="off" aria-describedby="order-name-note">
        <span class="small" id="order-name-note">Можно указать вымышленное имя.</span>
      </label>
      <fieldset class="order-fulfillment">
        <legend>Способ получения</legend>
        <div class="fulfillment-options">
          <label><input type="radio" name="fulfillment" value="pickup" checked> Самовывоз</label>
          <label><input type="radio" name="fulfillment" value="delivery"> Доставка</label>
        </div>
      </fieldset>
      <section id="delivery-fields" class="delivery-fields" aria-label="Адрес доставки" hidden>
        <label class="order-name-field" for="checkout-address">Адрес доставки
          <input type="text" id="checkout-address" maxlength="160" autocomplete="off" disabled aria-describedby="delivery-note" placeholder="Например, Садовая улица, 8">
        </label>
        <p id="delivery-note" class="small">Введите вымышленный адрес или выберите точку на карте.</p>
        ${demoMap()}
      </section>
      <aside aria-label="Итог покупки">
        <div class="order-meta"><h2>Ваш заказ</h2><a href="#cart">Изменить</a></div>
        <ul aria-label="Выбранные работы">${rows}</ul>
        <p class="order-total">Итого <strong>${money(total())}</strong></p>
        <button type="submit" class="button checkout-submit"><span class="checkout-spinner" aria-hidden="true" hidden></span><span data-submit-label>Завершить без оплаты</span></button>
        <p class="sr" role="status" data-checkout-status></p>
        <p class="small">Это учебная покупка. Оплаты и реальной отправки не будет.</p>
      </aside>
    </form>
  </section>`;
}
function confirm(){
  const catalog=catalogRoutes.includes(section)?section:homeSection;
  // Name/address live only until the first confirmation render; never in the saved receipt.
  const recipient=pendingRecipient;
  pendingRecipient=null;
  if (!receipt || !Number.isFinite(receipt.total)) {
    main.innerHTML=`<section class="order-confirmation"><h1>Покупок пока нет</h1>
      <a class="button secondary" href="#${catalog}">Продолжить просмотр</a></section>`;
    return;
  }
  const lines=Array.isArray(receipt.items)?receipt.items.filter(row=>row && typeof row.title==='string' && Number.isFinite(row.price)):[];
  const method=receipt.fulfillment==='delivery'?'Доставка':receipt.fulfillment==='pickup'?'Самовывоз':'';
  const date=new Date(Number.isFinite(receipt.completedAt)?receipt.completedAt:NaN);
  const localTime=Number.isFinite(date.getTime())?`<time datetime="${date.toISOString()}">${esc(new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeStyle:'short'}).format(date))}</time>`:'';
  const row=(caption,value)=>`<div><dt>${caption}</dt><dd>${value}</dd></div>`;
  main.innerHTML=`<section class="order-confirmation" aria-labelledby="confirmation-title">
    <h1 id="confirmation-title">Покупка завершена</h1>
    <p>Деньги не списаны. Реальной отправки не будет.</p>
    <section class="receipt-items" aria-labelledby="receipt-items-title">
      <h2 id="receipt-items-title">Ваш заказ</h2>
      ${lines.length?`<ul>${lines.map(({title,price})=>`<li><span>${esc(title)} <span class="receipt-qty">× 1</span></span><strong>${money(price)}</strong></li>`).join('')}</ul>`:(Number.isInteger(receipt.n)?`<p>Работ в заказе: ${receipt.n}</p>`:'')}
      <p class="receipt-total"><span>Итого</span><strong>${money(receipt.total)}</strong></p>
    </section>
    ${recipient?.name || method || localTime?`<dl class="receipt-details">
      ${recipient?.name?row('Имя',esc(recipient.name)):''}
      ${method?row('Способ получения',method):''}
      ${method==='Доставка' && recipient?.address?row('Адрес доставки',esc(recipient.address)):''}
      ${localTime?row('Дата и время',localTime):''}
    </dl>`:''}
    <div class="receipt-actions">
      <a class="button" href="#${catalog}">Продолжить просмотр</a>
      <a class="button secondary" data-receipt-link href="https://www.youtube.com/watch?v=dQw4w9WgXcQ" target="_blank" rel="noopener noreferrer">Скачать чек</a>
    </div>
  </section>`;
}
function render(event){
  const legacySculptures=location.hash==='#sculptures';
  if(legacySculptures){catalogFilter='sculptures';writeFilterUrl('#interior');}
  const r=route();
  if(nextWork&&nextWork===location.hash)history.replaceState({...history.state,galleryBack:true},"");
  nextWork="";
  if(r==='content'){main.focus();return;}
  if(r!=='done')pendingRecipient=null;
  const old=view, changed=r!==view||event===undefined;
  const catalogWas=catalogRoutes.includes(old);
  if(catalogWas&&old!==r){logCatalogSearch();lastCatalog[old]=window.scrollY;}
  mediaObserver?.disconnect();visibleObserver?.disconnect();
  observer?.disconnect();observer=null;view=r;
  if(catalogRoutes.includes(r)){
    section=r;catalog();if(changed)lab.signal('catalog_view',{section});
  }else if(r.startsWith('work/')){
    product=byId.get(r.split('/')[1]);if(product)section=homeSection;
    detail(product);if(product&&changed)lab.signal('artwork_open',{artwork_id:product.id});
  }else if(r==='cart'){basket();if(changed)lab.signal('cart_check',{items:cart.size,total_rub:total()});}
  else if(r==='checkout'){checkout();if(changed&&cart.size)lab.signal('checkout_start',{items:cart.size,total_rub:total()});}
  else if(r==='done'){confirm();}
  else{main.innerHTML=br()+'<h1 class="heading">Страница не найдена</h1>';}
  sync();
  if(event){main.focus({preventScroll:true});window.scrollTo(0,catalogRoutes.includes(r)?(lastCatalog[r]||0):0);}
  watch(main);
  if(!main.querySelector(".media"))finishLoading();
  document.title=(r.startsWith('work/')&&product?product.title+' · ':'')+'ИИскусство';
}
const touchLayout=window.matchMedia('(max-width:630px),(pointer:coarse)');
main.addEventListener('change',e=>{
  const input=e.target.closest('[data-catalog-dropdown]');
  if(!input)return;
  const key=input.dataset.catalogDropdown,value=input.value;
  logCatalogSearch();
  if(key==='type'&&filters.some(([v])=>v===value))catalogFilter=value;
  else if(key==='author'&&['all','gpt-image'].includes(value))authorFilter=value;
  else return;
  // Do not replace/refocus the native select while iOS dismisses its picker.
  if(touchLayout.matches)input.blur();
  input.closest('.catalog-field').querySelector('.catalog-value').textContent=input.selectedOptions[0].textContent;
  writeFilterUrl();
  catalogResults();
  msg('Товаров в каталоге: '+current.length);
  lab.signal('filters_apply',{dimension:key,value});
});
document.addEventListener('pointerdown',()=>main.classList.remove('filter-keyboard'));
document.addEventListener('keydown',e=>{
  if(e.key==='Tab')main.classList.add('filter-keyboard');
  if(e.key==='Escape'&&catalogSearchOpen&&e.target.closest?.('#catalog-search-form')&&touchLayout.matches){
    e.preventDefault();toggleCatalogSearch(false);
  }
});
document.addEventListener('click',e=>{
  if(view==='done'&&e.target.closest('[data-receipt-link]')){lab.receiptClick();return;}
  const search=e.target.closest('[data-cat-search]');
  if(search){toggleCatalogSearch(search.dataset.catSearch==='open');return;}
  const rem=e.target.closest('[data-remove]');if(rem){cart.delete(rem.dataset.remove);sync();basket();watch(main);main.querySelector('h1')?.setAttribute('tabindex','-1');main.querySelector('h1')?.focus();msg('Работа удалена');return;}
  const b=e.target.closest('[data-act]');if(!b)return;
  switch(b.dataset.act){
    case 'add':
    case 'remove-work': {
      if(!product||!view.startsWith('work/'))break;
      const adding=b.dataset.act==='add';
      if(adding)cart.add(product.id);else cart.delete(product.id);
      sync();
      if(adding)lab.signal('cart_add',{artwork_id:product.id,total_rub:total()});
      const actions=document.querySelector('#work-actions');
      actions.innerHTML=workActions(product);
      actions.firstElementChild.focus({preventScroll:true});
      msg(adding?'Работа в корзине':'Работа удалена из корзины');
      break;
    }
    case 'load':batch();break;
  }
});
main.addEventListener('change', event => {
  const field=event.target;
  if (field.matches('#checkout-form input[name="fulfillment"]')) refreshAddress(field.form);
});
main.addEventListener('click', event => {
  const pin=event.target.closest('#checkout-form [data-address-pin]');
  if (!pin) return;
  const field=pin.form.querySelector('#checkout-address');
  if (field.disabled) return;
  field.value=demoAddresses[Number(pin.dataset.addressPin)].address;
  refreshAddress(pin.form);
  msg('Выбран адрес: '+field.value);
});
main.addEventListener('input', event => {
  const field=event.target;
  if (field.matches('#checkout-form input[name="name"]')) {
    field.setCustomValidity(field.value.trim() ? '' : 'Укажите имя.');
  } else if (field.matches('#checkout-address')) {
    refreshAddress(field.form);
  }
});
main.addEventListener('submit', event => {
  const form = event.target;
  if (form.id !== 'checkout-form') return;
  event.preventDefault();
  if (view !== 'checkout' || !cart.size || form.dataset.submitting) return;
  const name = form.elements.namedItem('name');
  if (!name.value.trim()) {
    name.setCustomValidity('Укажите имя.');
    name.reportValidity();
    return;
  }
  const fulfillment=form.elements.namedItem('fulfillment').value==='delivery'?'delivery':'pickup';
  const address=form.querySelector('#checkout-address');
  if (fulfillment==='delivery' && !address.value.trim()){
    address.setCustomValidity('Укажите адрес доставки.');
    address.reportValidity();
    return;
  }
  const ordered=items(), amount=total();
  const recipient={name:name.value.trim(), address:fulfillment==='delivery'?address.value.trim():''};
  form.dataset.submitting='true';
  form.querySelector('[data-submit-label]').textContent='Оформляем покупку…';
  form.querySelector('.checkout-spinner').hidden=false;
  form.querySelector('[data-checkout-status]').textContent='Оформляем покупку…';
  for (const control of form.elements) control.disabled=true;
  msg('');
  window.setTimeout(()=>{
    if (!form.isConnected || view!=='checkout' || route()!=='checkout') return;
    pendingRecipient=recipient;
    form.reset();
    receipt={
      n:ordered.length,
      items:ordered.map(({title,price})=>({title,price})),
      total:amount,
      fulfillment,
      completedAt:Date.now()
    };
    try { sessionStorage.setItem(receiptKey, JSON.stringify(receipt)); } catch {}
    lab.finish(ordered, receipt.total);
    cart.clear();
    sync();
    go('done');
  }, 1000);
});
window.addEventListener('hashchange',render);
if(!lab.started())lab.start();
sync();render();
})();
