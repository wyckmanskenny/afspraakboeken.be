import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const {Window}=await import(process.env.HAPPY_DOM_MODULE||'happy-dom');
const root=new URL('../',import.meta.url);
const home=fs.readFileSync(new URL('index.html',root),'utf8');
const shared=fs.readFileSync(new URL('site.js',root),'utf8');
const motion=fs.readFileSync(new URL('assets/js/home-motion.js',root),'utf8');

function page(width=390){
 const w=new Window({url:'https://afspraakboeken.be/'});
 w.happyDOM.setViewport({width,height:900});
 w.document.body.innerHTML=home.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g,'');
 return w;
}
function run(w,code){vm.runInNewContext(code,{document:w.document,location:w.location,URL,console});}
function media(w,{reduced=false,desktop=true}={}){
 const queries=new Map();
 w.matchMedia=query=>{
  if(!queries.has(query)){
   const state=new w.EventTarget();
   state.matches=query.includes('prefers-reduced-motion')?reduced:desktop;
   state.media=query;
   queries.set(query,state);
  }
  return queries.get(query);
 };
 return {change(query,value){const state=w.matchMedia(query);state.matches=value;state.dispatchEvent(new w.Event('change'));}};
}

test('Mobile menu closes on Escape, outside click and a selected link without trapping focus',async()=>{
 const w=page(),d=w.document;
 run(w,shared);
 const toggle=d.querySelector('.menu-toggle'),navigation=d.getElementById('navigation'),solutions=d.querySelector('.solutions-menu');
 const footer=d.querySelector('footer').innerHTML;
 toggle.click();
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 assert.equal(toggle.querySelector('.menu-label').textContent,'Sluiten');
 assert.ok(navigation.classList.contains('open'));
 solutions.dispatchEvent(new w.PointerEvent('pointerenter',{pointerType:'mouse'}));
 assert.equal(solutions.open,false,'Mobile navigation must not open solutions accidentally on pointer hover');
 solutions.open=true;
 const summary=solutions.querySelector('summary');summary.focus();
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(solutions.open,false);
 assert.equal(d.activeElement,toggle);
 toggle.click();summary.focus();d.querySelector('main').click();
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(d.activeElement,toggle);
 toggle.click();
 const link=navigation.querySelector('a[href="/contact/"]');
 link.focus();link.addEventListener('click',event=>event.preventDefault());link.click();
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(toggle.querySelector('.menu-label').textContent,'Menu');
 assert.equal(d.activeElement,toggle);
 assert.equal(d.querySelector('footer').innerHTML,footer,'Menu interactions must not rewrite footer navigation');
 await w.happyDOM.close();
});

test('Switching between mobile and desktop does not leave keyboard focus inside hidden navigation',async()=>{
 const w=page(1440),d=w.document,queries=media(w);
 run(w,shared);
 const toggle=d.querySelector('.menu-toggle'),summary=d.querySelector('.solutions-menu summary');
 summary.focus();
 queries.change('(min-width: 1280px)',false);
 assert.equal(d.activeElement,toggle);
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 toggle.click();
 queries.change('(min-width: 1280px)',true);
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 assert.equal(d.activeElement,summary);
 await w.happyDOM.close();
});

test('The recorded demo plays only after a click and closes with focus and playback restored',async()=>{
 const w=page(),d=w.document;
 media(w,{reduced:true,desktop:false});
 const video=d.getElementById('hero-demo-video'),dialog=d.getElementById('film-dialog'),trigger=d.querySelector('[data-open-film]');
 let plays=0,pauses=0;
 video.play=()=>{plays++;return Promise.reject(new Error('Autoplay blocked by test browser'));};
 video.pause=()=>{pauses++;};
 run(w,motion);
 assert.equal(plays,0);assert.equal(dialog.open,false);
 assert.equal(video.autoplay,false);assert.equal(video.preload,'none');
 trigger.focus();
 const click=new w.MouseEvent('click',{bubbles:true,cancelable:true,button:0});trigger.dispatchEvent(click);
 await Promise.resolve();
 assert.equal(click.defaultPrevented,true);
 assert.equal(dialog.open,true);assert.equal(plays,1);
 assert.equal(d.activeElement,dialog.querySelector('[data-close-film]'));
 dialog.querySelector('[data-close-film]').click();
 assert.equal(dialog.open,false);assert.equal(pauses,1);assert.equal(d.activeElement,trigger);
 const modified=new w.MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true});trigger.dispatchEvent(modified);
 assert.equal(modified.defaultPrevented,false,'A modified click must retain the direct video link');
 assert.equal(dialog.open,false);assert.equal(plays,1);
 await w.happyDOM.close();
});

test('The film keeps a direct link fallback when modal dialogs are unsupported',async()=>{
 const w=page(),d=w.document;
 media(w,{reduced:true,desktop:false});
 d.getElementById('film-dialog').showModal=undefined;
 run(w,motion);
 const trigger=d.querySelector('[data-open-film]'),click=new w.MouseEvent('click',{bubbles:true,cancelable:true});
 trigger.dispatchEvent(click);
 assert.equal(click.defaultPrevented,false);
 assert.ok(fs.existsSync(new URL('.'+trigger.getAttribute('href'),root)));
 await w.happyDOM.close();
});

test('Reduced motion removes parallax and reveals pending content immediately',async()=>{
 const w=page(1440),d=w.document,queries=media(w);
 const heading=d.querySelector('.product-duo-intro');
 heading.getBoundingClientRect=()=>({top:1500,bottom:1700,height:200});
 const moving=d.querySelector('[data-parallax]');
 moving.parentElement.getBoundingClientRect=()=>({top:0,bottom:400,height:400});
 let scheduled=[],observed=[],disconnected=0;
 w.requestAnimationFrame=callback=>{scheduled.push(callback);return scheduled.length;};
 w.IntersectionObserver=class{observe(element){observed.push(element);}unobserve(){}disconnect(){disconnected++;}};
 run(w,motion);
 assert.ok(heading.classList.contains('reveal-pending'));
 assert.ok(observed.includes(heading));
 scheduled.shift()();
 assert.notEqual(moving.style.getPropertyValue('--parallax-y'),'');
 queries.change('(prefers-reduced-motion: reduce)',true);
 assert.equal(moving.style.getPropertyValue('--parallax-y'),'');
 assert.equal(d.querySelectorAll('.reveal-pending').length,0);
 assert.equal(disconnected,1);
 const count=scheduled.length;
 w.dispatchEvent(new w.Event('scroll'));
 assert.equal(scheduled.length,count,'Reduced motion must not schedule further scroll movement');
 await w.happyDOM.close();
});

test('Every public page loads the same shared navigation assets and retains privacy controls',async()=>{
 const urls=[...fs.readFileSync(new URL('sitemap.xml',root),'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
 const versions=new Set();
 for(const url of urls){
  const pathname=new URL(url).pathname,html=fs.readFileSync(new URL('.'+pathname+'index.html',root),'utf8'),w=new Window({url});
  w.document.write(html);const d=w.document;
  const stylesheet=[...d.querySelectorAll('link[rel=stylesheet]')].find(link=>link.href.includes('/assets/css/navigation.css'));
  const script=[...d.querySelectorAll('script[src]')].find(script=>new URL(script.src).pathname==='/site.js');
  assert.ok(stylesheet,url);assert.ok(script,url);versions.add(new URL(stylesheet.href).search+'|'+new URL(script.src).search);
  assert.ok(d.querySelector('[data-cookie-settings]'),url);
  assert.ok(d.querySelector('a[href="/algemene-voorwaarden/"]'),url);
  assert.ok(d.querySelector('a[href="/cookiebeleid/"]'),url);
  await w.happyDOM.close();
 }
 assert.equal(versions.size,1);
});
