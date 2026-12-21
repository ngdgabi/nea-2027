'use strict';
const q = (s) => document.querySelector(s);
const field = q('#pass');
const notice = q('#hint');
const toggle = q('.view');
const submit = q('.read');
const entry = q('#cover');
const issue = q('#issue');
const buffer = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
let rev = 0;
function reveal(on) {
  field.type = on ? 'text' : 'password';
  toggle.setAttribute('aria-pressed',String(on));
  toggle.textContent = on ? 'Elrejt' : 'Mutat';
}
toggle.addEventListener('click',()=> {reveal(field.type === 'password');field.focus();});
field.addEventListener('input',()=>{notice.textContent='';field.removeAttribute('aria-invalid');});
function lock() {
  rev++;
  field.value = '';
  reveal(false);
  field.disabled = toggle.disabled = submit.disabled = false;
  issue.replaceChildren();
  issue.hidden = true;
  entry.hidden = false;
  notice.textContent='';
  document.title='NEA 2027 · Civil tájékoztató';
  if(location.hash) history.replaceState(null,'',location.pathname);
  window.scrollTo(0,0);
}
window.addEventListener('pagehide',lock);
window.addEventListener('pageshow',e=>{ if(e.persisted) lock(); });
q('#unlock').addEventListener('submit',async e=>{
  e.preventDefault();
  if (submit.disabled || !field.value) return;
  if(!globalThis.crypto?.subtle){ notice.textContent='A megnyitáshoz használj korszerű böngészőt és HTTPS-kapcsolatot.'; return; }
  const attempt = ++rev;
  const raw = new TextEncoder().encode(field.value);
  field.value = '';
  reveal(false);
  field.disabled = toggle.disabled = submit.disabled = true;
  notice.textContent = 'Megnyitás folyamatban…';
  let decrypting=false;
  try {
    const res = await fetch('./kiadas.json',{cache:'no-store',credentials:'omit'});
    if(!res.ok) throw Error();
    const env = await res.json();
    if (env.version !== 1 || env.iterations !== 1000000) throw Error();
    const keyMaterial = await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey']);
    raw.fill(0);
    const key = await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:buffer(env.salt),iterations:env.iterations},keyMaterial,{name:'AES-GCM',length:256},false,['decrypt']);
    decrypting=true;
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:buffer(env.iv),tagLength:128},key,buffer(env.data));
    decrypting=false;
    if(attempt!==rev)return;
    const frag=document.createElement('template');
    frag.innerHTML = new TextDecoder().decode(bytes);
    new Uint8Array(bytes).fill(0);
    issue.replaceChildren(frag.content);
    q('#close').addEventListener('click',()=>{lock();field.focus({preventScroll:true});});
    q('#print').addEventListener('click',()=>window.print());
    const all=q('#all');
    const groups=[...issue.querySelectorAll('details')];
    const expanded=()=>groups.every(d=>d.open);
    function status(){all.textContent=expanded()?'Mindet bezárom':'Mindet megnyitom';all.setAttribute('aria-expanded',String(expanded()));}
    groups.forEach(d=>d.addEventListener('toggle',status));
    all.addEventListener('click',()=>{const show=!expanded();groups.forEach(d=>d.open=show);status();});
    status();
    notice.textContent='';
    entry.hidden=true;
    issue.hidden=false;
    window.scrollTo(0,0);
    q('#first').focus({preventScroll:true});
  } catch(err) {
    if(attempt!==rev) return;
    if(decrypting && err.name==='OperationError'){
      notice.textContent='A jelszó nem megfelelő. Próbáld újra.';
      field.setAttribute('aria-invalid','true');
    } else {
      notice.textContent='A kiadvány nem tölthető be. Frissítsd az oldalt, és próbáld újra.';
    }
  } finally {
    raw.fill(0);
    if(attempt===rev){field.disabled=toggle.disabled=submit.disabled=false;if(!entry.hidden)field.focus({preventScroll:true});}
  }
});
let prior = [];
window.addEventListener('beforeprint',()=>{prior=[...issue.querySelectorAll('details:not([open])')];prior.forEach(d=>d.open=true);});
window.addEventListener('afterprint',()=>{prior.forEach(d=>d.open=false);prior=[];});
