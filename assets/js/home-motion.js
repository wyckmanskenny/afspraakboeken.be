'use strict';
(() => {
 const win = document.defaultView;
 const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
 const desktop = win.matchMedia('(min-width: 1001px) and (hover: hover) and (pointer: fine)');
 const moving = [...document.querySelectorAll('[data-parallax]')];
 let frame = null;
 const paint = () => {
  frame = null;
  if (reduced.matches || !desktop.matches || document.hidden) return;
  for (const element of moving) {
   const bounds = element.parentElement.getBoundingClientRect();
   if (bounds.bottom < -100 || bounds.top > win.innerHeight + 100) continue;
   const distance = win.innerHeight / 2 - (bounds.top + bounds.height / 2);
   const offset = Math.max(-28, Math.min(28, distance * Number(element.dataset.parallax || 0)));
   element.style.setProperty('--parallax-y', `${offset.toFixed(2)}px`);
  }
 };
 const schedule = () => { if (frame === null && !reduced.matches && desktop.matches) frame = win.requestAnimationFrame(paint); };
 const reset = () => { for (const element of moving) element.style.removeProperty('--parallax-y'); schedule(); };
 win.addEventListener('scroll', schedule, {passive: true});
 win.addEventListener('resize', reset); win.addEventListener('load', schedule);
 document.addEventListener('visibilitychange', schedule);
 reduced.addEventListener('change', reset); desktop.addEventListener('change', reset); schedule();

 // Progressive enhancement: content never depends on animation to be accessible.
 let observer;
 if ('IntersectionObserver' in win && !reduced.matches) {
  observer = new win.IntersectionObserver(entries => {
   for (const entry of entries) if (entry.isIntersecting) {
    entry.target.classList.remove('reveal-pending'); observer.unobserve(entry.target);
   }
  }, {rootMargin: '0px 0px 60px 0px', threshold: .04});
  for (const element of document.querySelectorAll('.product-duo-intro, .lead-proof-heading, .lead-proof-stat, .section-heading, .steps-grid article, .product-gallery-copy, .product-gallery-card, .brand-copy, .feature-overview > h2')) {
   if (element.getBoundingClientRect().top < win.innerHeight) continue;
   element.classList.add('reveal-ready', 'reveal-pending'); observer.observe(element);
  }
 }
 reduced.addEventListener('change', () => {
  if (!reduced.matches) return;
  observer?.disconnect();
  for (const element of document.querySelectorAll('.reveal-pending')) element.classList.remove('reveal-pending');
 });

 const dialog = document.getElementById('film-dialog');
 const video = document.getElementById('hero-demo-video');
 if (!dialog || !video || typeof dialog.showModal !== 'function') return;
 let trigger;
 for (const link of document.querySelectorAll('[data-open-film]')) link.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
  event.preventDefault(); trigger = link; dialog.showModal();
  dialog.querySelector('[data-close-film]').focus();
  const playing = video.play(); if (playing?.catch) playing.catch(() => {});
 });
 dialog.querySelector('[data-close-film]').addEventListener('click', () => dialog.close());
 dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
 });
 dialog.addEventListener('close', () => { video.pause(); trigger?.focus(); });
 document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
})();
