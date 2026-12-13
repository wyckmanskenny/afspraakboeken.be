import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const {Window}=await import(process.env.HAPPY_DOM_MODULE||'happy-dom');
const home=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const prices=fs.readFileSync(new URL('../prijzen/index.html',import.meta.url),'utf8');
const code=fs.readFileSync(new URL('../site.js',import.meta.url),'utf8');
for(const [title,html,url] of [['home',home,'https://afspraakboeken.be/'],['pricing',prices,'https://afspraakboeken.be/prijzen/']])test(`${title}: demo, information, trial and login remain distinct`,async()=>{
 const w=new Window({url});w.document.body.innerHTML=html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g,'');
 vm.runInNewContext(code,{document:w.document,location:w.location,URL,console});
 assert.equal(w.document.querySelector('[data-app-link=trial]').href,'https://app.afspraakboeken.be/registreren/?mode=trial');
 assert.ok(w.document.querySelector('a[href="/contact/"]'));
 const demo=w.document.querySelector(title==='home'?'.hero .hero-play':'.preview-bar a');
 assert.equal(new URL(demo.href).searchParams.get('mode'),title==='home'?'book':'choose');
 if(title==='home'){
  assert.equal(w.document.querySelector('.preview-bar a[data-open-film]').getAttribute('href'),'/assets/demo/afspraakboeken-demo.mp4');
  assert.ok(w.document.querySelector('a[href*="mode=request"]'));
 }
 assert.equal(w.document.querySelector('[data-app-link=app]').textContent,'Inloggen');
 assert.equal(w.document.querySelector('#contact-form'),null);assert.ok(!w.document.body.textContent.includes('door Wycked'));
 await w.happyDOM.close();
});
test('Pricing remains on request without a published tariff or automatic charges',()=>{
 assert.match(prices,/Prijs op aanvraag/);assert.doesNotMatch(prices,/€\s*\d/);assert.match(prices,/Geen automatische betaling/);assert.match(prices,/14 dagen/);
});

const solutions=fs.readFileSync(new URL('../alles-in-1/index.html',import.meta.url),'utf8'),contact=fs.readFileSync(new URL('../contact/index.html',import.meta.url),'utf8');
test('All marketing pages share the same header and link to existing feature sections',()=>{
 const headers=[home,prices,solutions,contact].map(s=>s.match(/<header class="header">[\s\S]*?<\/header>/)[0]);assert.ok(headers.every(x=>x===headers[0]));for(const id of ['contactformulier','afspraken','aanvragen','crm'])assert.ok(solutions.includes('id="'+id+'"'));assert.match(solutions,/extra, betalende module/);
});
test('Solutions menu supports opening, Escape and outside click',async()=>{
 const w=new Window({url:'https://afspraakboeken.be/'});w.happyDOM.setWindowSize({width:1440,height:900});w.document.body.innerHTML=home;vm.runInNewContext(code,{document:w.document,location:w.location,URL,console});const details=w.document.querySelector('.solutions-menu');assert.equal(details.querySelector('summary').textContent,'Oplossingen');assert.equal(w.document.querySelector('#navigation a[href="/#voor-jouw-zaak"]'),null);assert.equal(w.document.querySelector('#navigation a[href="/contact/"]').textContent,'Contacteer ons');details.dispatchEvent(new w.PointerEvent('pointerenter',{pointerType:'touch'}));assert.equal(details.open,false);details.dispatchEvent(new w.PointerEvent('pointerenter',{pointerType:'mouse'}));assert.equal(details.open,true);details.dispatchEvent(new w.PointerEvent('pointerleave',{pointerType:'mouse'}));await new Promise(r=>setTimeout(r,250));assert.equal(details.open,false);details.open=true;w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(details.open,false);details.open=true;w.document.body.click();assert.equal(details.open,false);await w.happyDOM.close();
});
test('Information form preserves data after failure and only confirms a successful submission',async()=>{
 const w=new Window({url:'https://afspraakboeken.be/contact/?interesse=crm'});w.document.body.innerHTML=contact;let sent=[],succeed=false;
 const fetch=async(url,options)=>{sent.push({url,data:JSON.parse(options.body)});return {ok:succeed,json:async()=>succeed?{message:'Bedankt'}:{error:'Probeer opnieuw'}};};
 vm.runInNewContext(fs.readFileSync(new URL('../contact/contact.js',import.meta.url),'utf8'),{document:w.document,location:w.location,URLSearchParams,FormData:w.FormData,fetch,console});const form=w.document.getElementById('contact-form');form.elements.name.value='Test';form.elements.company.value='Testbedrijf';form.elements.email.value='test@example.test';assert.match(form.elements.message.value,/CRM/);
 form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));assert.equal(form.hidden,false);assert.equal(form.elements.name.value,'Test');assert.equal(w.document.getElementById('contact-success').hidden,true);assert.match(w.document.getElementById('contact-status').textContent,/opnieuw/);
 succeed=true;form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));assert.equal(form.hidden,true);assert.equal(w.document.getElementById('contact-success').hidden,false);assert.equal(sent[1].url,'https://app.afspraakboeken.be/api/index.php?route=contact');assert.equal(sent[1].data.company,'Testbedrijf');await w.happyDOM.close();
});
test('Homepage shortcuts appear at ten percent scroll and disappear above the threshold',async()=>{
 const w=new Window({url:'https://afspraakboeken.be/'});w.document.body.innerHTML=home;Object.defineProperty(w.document.documentElement,'scrollHeight',{value:5000,configurable:true});Object.defineProperty(w,'innerHeight',{value:1000,configurable:true});Object.defineProperty(w,'scrollY',{value:0,writable:true,configurable:true});vm.runInNewContext(code,{document:w.document,location:w.location,URL,console});const bar=w.document.getElementById('floating-actions');assert.equal(bar.hidden,true);w.scrollY=400;w.dispatchEvent(new w.Event('scroll'));assert.equal(bar.hidden,false);assert.ok(bar.querySelector('[data-demo-booking]').href.includes('mode=book&'));w.scrollY=399;w.dispatchEvent(new w.Event('scroll'));assert.equal(bar.hidden,true);await w.happyDOM.close();
});

test('Installation help only prefills an editable message and switching topic protects manual input',async()=>{
 const w=new Window({url:'https://afspraakboeken.be/contact/?interesse=installatie'});
 try{
  const d=w.document;d.body.innerHTML=contact;
  vm.runInNewContext(fs.readFileSync(new URL('../contact/contact.js',import.meta.url),'utf8'),{document:d,location:w.location,URLSearchParams,FormData:w.FormData,console});
  const field=d.querySelector('[name=message]'),topic=d.getElementById('interest');
  assert.match(field.value,/website plaatsen/);
  topic.value='prijs';topic.dispatchEvent(new w.Event('change'));assert.match(field.value,/prijsvoorstel/);
  field.value='Kan je me helpen?';topic.value='demo';topic.dispatchEvent(new w.Event('change'));
  assert.equal(field.value,'Kan je me helpen?');
 }finally{await w.happyDOM.close();}
});
