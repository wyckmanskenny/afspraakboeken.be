'use strict';
// The packaged homepage points to the separate app. The private review copy
// lives under /website/ alongside the app and keeps its navigation local.
const appBase=location.hostname.endsWith('.chatgpt.site')&&location.pathname.startsWith('/website/')?new URL('../',location.href):new URL('https://app.afspraakboeken.be/');
const targets={app:new URL('./',appBase),register:new URL('registreren/',appBase),trial:new URL('registreren/?mode=trial',appBase),booking:new URL('demo/?mode=choose&tenant=lune&v=0.20.1',appBase)};
for(const link of document.querySelectorAll('[data-app-link]')){const target=targets[link.dataset.appLink];if(target)link.href=target.href;}
const header=document.querySelector('.header'),menu=header?.querySelector('.menu-toggle'),navigation=header?.querySelector('#navigation');
const solutionsMenu=header?.querySelector('.solutions-menu');
const viewport=document.defaultView;
const desktopNavigation=viewport.matchMedia('(min-width: 1280px)');
let solutionCloseTimer;
function closeSolutions(){viewport.clearTimeout(solutionCloseTimer);if(solutionsMenu)solutionsMenu.open=false;}
function closeMenu(returnFocus=false){
 closeSolutions();
 if(!menu||!navigation)return;
 menu.setAttribute('aria-expanded','false');navigation.classList.remove('open');
 const label=menu.querySelector('.menu-label');if(label)label.textContent='Menu';
 if(returnFocus)menu.focus();
}
menu?.addEventListener('click',()=>{
 if(menu.getAttribute('aria-expanded')==='true'){closeMenu();return;}
 menu.setAttribute('aria-expanded','true');navigation.classList.add('open');
 const label=menu.querySelector('.menu-label');if(label)label.textContent='Sluiten';
});
navigation?.addEventListener('click',event=>{if(event.target.closest('a'))closeMenu(!desktopNavigation.matches&&navigation.contains(document.activeElement));});
document.addEventListener('click',event=>{
 if(menu?.getAttribute('aria-expanded')==='true'&&!header.contains(event.target))closeMenu(navigation.contains(document.activeElement));
 else if(solutionsMenu?.open&&!solutionsMenu.contains(event.target))closeSolutions();
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(menu?.getAttribute('aria-expanded')==='true'){closeMenu(true);event.preventDefault();}
 else if(solutionsMenu?.open){closeSolutions();solutionsMenu.querySelector('summary').focus();event.preventDefault();}
});
desktopNavigation.addEventListener('change',()=>{
 const focusInMenu=navigation?.contains(document.activeElement);
 closeMenu();
 // Do not leave keyboard focus inside a navigation that has just become hidden.
 if(!desktopNavigation.matches&&focusInMenu)menu.focus();
 else if(desktopNavigation.matches&&document.activeElement===menu)navigation.querySelector('summary,a')?.focus();
});
header?.addEventListener('focusout',()=>viewport.setTimeout(()=>{
 if(menu?.getAttribute('aria-expanded')==='true'&&!header.contains(document.activeElement))closeMenu();
},0));
for(const button of document.querySelectorAll('[data-palette]'))button.addEventListener('click',()=>{document.querySelector('[data-brand-demo]').dataset.palette=button.dataset.palette;for(const item of document.querySelectorAll('button[data-palette]'))item.setAttribute('aria-pressed',String(item===button))});
const demo=document.getElementById('demo-dialog'),frame=document.getElementById('demo-frame');let previousFocus;
for(const button of document.querySelectorAll('[data-open-demo]'))button.addEventListener('click',()=>{previousFocus=document.activeElement;if(!frame.getAttribute('src'))frame.src=targets.booking.href;demo.showModal();document.getElementById('close-demo').focus()});
document.getElementById('close-demo')?.addEventListener('click',()=>demo.close());
demo?.addEventListener('close',()=>previousFocus?.focus());
for(const link of document.querySelectorAll('[data-open-faq]'))link.addEventListener('click',()=>{document.getElementById(link.dataset.openFaq).open=true});

for(const link of navigation?.querySelectorAll('a')||[]){const url=new URL(link.href,location.href);if(url.origin===location.origin&&!url.hash&&url.pathname===location.pathname)link.setAttribute('aria-current','page');}

// Hover for a mouse; native details click/keyboard behavior remains available.
solutionsMenu?.addEventListener('pointerenter',event=>{if(event.pointerType!=='mouse'||!desktopNavigation.matches)return;viewport.clearTimeout(solutionCloseTimer);solutionsMenu.open=true;});
solutionsMenu?.addEventListener('pointerleave',event=>{if(event.pointerType!=='mouse'||!desktopNavigation.matches)return;viewport.clearTimeout(solutionCloseTimer);solutionCloseTimer=viewport.setTimeout(()=>{if(!solutionsMenu.contains(document.activeElement))solutionsMenu.open=false;},220);});
solutionsMenu?.addEventListener('focusout',()=>{viewport.setTimeout(()=>{if(!solutionsMenu.contains(document.activeElement)&&!solutionsMenu.matches(':hover'))closeSolutions();},0);});

// The shell keeps its height while the floating bar becomes a little more compact.
// A single animation-frame update avoids layout work in scroll handlers.
let navigationFrame;
const updateNavigation=()=>{navigationFrame=null;header?.classList.toggle('is-scrolled',viewport.scrollY>48);};
const scheduleNavigation=()=>{if(navigationFrame==null)navigationFrame=viewport.requestAnimationFrame(updateNavigation);};
viewport.addEventListener('scroll',scheduleNavigation,{passive:true});updateNavigation();

// Homepage-only shortcuts, revealed after ten percent of the scrollable page.
const floatingActions=document.getElementById('floating-actions');
if(floatingActions){
 const updateFloating=()=>{const distance=document.documentElement.scrollHeight-viewport.innerHeight;floatingActions.hidden=distance<=0||viewport.scrollY/distance<0.1;};
 viewport.addEventListener('scroll',updateFloating,{passive:true});viewport.addEventListener('resize',updateFloating);viewport.addEventListener('load',updateFloating);updateFloating();
}
