'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- storage ---------- */
const DB=new Promise((r,j)=>{const q=indexedDB.open('tunebox',1);q.onupgradeneeded=()=>{q.result.createObjectStore('songs',{keyPath:'id'});q.result.createObjectStore('kv')};q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const tx=async(s,m,f)=>{const d=await DB;return new Promise((res,rej)=>{const t=d.transaction(s,m),o=f(t.objectStore(s));t.oncomplete=()=>res(o&&o.result);t.onerror=()=>rej(t.error)})};
const dbAll=()=>tx('songs','readonly',s=>s.getAll()),dbPut=x=>tx('songs','readwrite',s=>s.put(x)),dbDel=id=>tx('songs','readwrite',s=>s.delete(id)),dbClear=()=>tx('songs','readwrite',s=>s.clear());
const kvGet=k=>tx('kv','readonly',s=>s.get(k)),kvSet=(k,v)=>tx('kv','readwrite',s=>s.put(v,k));
/* ---------- state ---------- */
const DEF={name:'mp3s',acc:'#7c6cff',theme:'light',cols:2,round:7,blur:true,bo:16,speed:1,bg:'',bg2:'',bgm:'solid',v:2};
const S={songs:[],covers:{},lists:[],liked:[],set:{...DEF},tab:'songs',album:null,list:null,q:'',sheet:null,exp:null,full:false,cur:null,queue:[],qi:0,shuf:false,rep:0,playing:false,ctx:[],alb:[],hsv:{},sel:null,reorder:false,log:{},counts:{},pos:{},up:[],sleep:null,dup:null,cz:null,czAlbum:null,arts:[],artImgs:{},av:'albums',artist:null,plHome:false,pins:[]};
const by=id=>S.songs.find(s=>s.id==id),cur=()=>by(S.cur);
const persist=()=>kvSet('app',{covers:S.covers,artImgs:S.artImgs,pins:S.pins,lists:S.lists,liked:S.liked,set:S.set});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmt=t=>isFinite(t)&&t>0?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
let tt;const toast=m=>{const e=$('#toast');e.textContent=m;e.classList.add('s');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('s'),2200)};
const dl=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
/* ---------- icons ---------- */
const sv=p=>`<svg viewBox="0 0 24 24" fill-rule="evenodd"><path d="${p}"/></svg>`;
const I={play:sv('M8 5v14l11-7z'),pause:sv('M6 5h4v14H6zm8 0h4v14h-4z'),next:sv('M6 18l8.5-6L6 6zM16 6h2v12h-2z'),prev:sv('M6 6h2v12H6zm3.5 6l8.5 6V6z'),
shuf:sv('M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.5 5.5 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.6 3.6-2.1 2.1H20v-5.5l-2 2z'),rep:sv('M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z'),
heart:sv('M12 21l-1.5-1.4C5.4 15 2 12 2 8.5 2 5.5 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.5 22 8.5c0 3.5-3.4 6.5-8.5 11.1z'),
plus:sv('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z'),down:sv('M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z'),back:sv('M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z'),
alb:sv('M12 2a10 10 0 100 20 10 10 0 000-20zm0 7a3 3 0 100 6 3 3 0 000-6z'),song:sv('M12 3v10.6A4 4 0 1014 17V7h4V3z'),list:sv('M3 13h12v-2H3zm0-6v2h12V7zm0 10h8v-2H3zm14-9v7.2a3 3 0 102 2.8V10h3V8z'),
gear:sv('M19.4 13a7.5 7.5 0 000-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 00-1.7-1L15 3h-4l-.4 3a7.5 7.5 0 00-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 000 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 3h4l.4-3c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4zM12 15a3 3 0 110-6 3 3 0 010 6z'),
dl:sv('M5 20h14v-2H5zM19 9h-4V3H9v6H5l7 7z'),
star:sv('M12 17.3 18.2 21l-1.6-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2 7.5 14l-1.7 7z'),
clock:sv('M12 2a10 10 0 100 20 10 10 0 000-20zm.5 5H11v6l5.2 3.1.8-1.3-4.5-2.7z'),
trend:sv('M16 6l2.3 2.3-4.9 4.9-4-4L2 16.6 3.4 18l6-6 4 4 6.3-6.3L22 12V6z'),
moon:sv('M9.4 2.3A9.5 9.5 0 1021.7 14.6 8 8 0 019.4 2.3z'),
close:sv('M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z'),
upl:sv('M5 20h14v-2H5zM5 11l1.4 1.4L11 8.8V17h2V8.8l4.6 4.6L19 12l-7-7z'),
wand:sv('M7.5 5.6 10 7 8.6 4.5 10 2 7.5 3.4 5 2 6.4 4.5 5 7zM19.5 15.4 17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5zM13.3 8.8 3 19.1 4.9 21 15.2 10.7z'),
chart:sv('M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z'),
tune:sv('M3 17v2h6v-2zM3 5v2h10V5zm10 14v2h2v-2h6v-2h-6v-2h-2v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z'),
person:sv('M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z'),
cam:sv('M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM9 2 7.2 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2h-3.2L15 2z'),
folder:sv('M10 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V8a2 2 0 00-2-2h-8z'),
check:sv('M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z'),up:sv('M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z'),chev:sv('M9.4 6 8 7.4l4.6 4.6L8 16.6 9.4 18l6-6z'),
dots:sv('M6 10a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z'),
edit:sv('M3 17.25V21h3.75L17.8 9.94l-3.75-3.75zM20.7 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75z'),
img:sv('M21 19V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5z'),
trash:sv('M6 19a2 2 0 002 2h8a2 2 0 002-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z'),sort:sv('M3 18h6v-2H3zM3 6v2h18V6zm0 7h12v-2H3z'),
sel:sv('M12 2a10 10 0 100 20 10 10 0 000-20zm-2 15-5-5 1.4-1.4L10 14.2l7.6-7.6L19 8z'),
grip:sv('M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z'),
plusList:sv('M14 10H3v2h11zm0-4H3v2h11zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2zM3 16h7v-2H3z'),
pin:sv('M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z')};
function imgFail(el){const d=document.createElement('div');d.className=el.className.replace(/\bart\b/,'art ph');d.innerHTML=el.classList.contains('rd')?I.person:'♪';el.replaceWith(d)}
/* ---------- ID3 tag reader ---------- */
const dec=(d,e)=>{try{let t;if(e==1||e==2){let le=e==1&&!(d[0]==0xFE&&d[1]==0xFF);if(d[0]==0xFF&&d[1]==0xFE){le=true;d=d.slice(2)}else if(d[0]==0xFE&&d[1]==0xFF)d=d.slice(2);t=new TextDecoder(le?'utf-16le':'utf-16be').decode(d)}else t=new TextDecoder(e==3?'utf-8':'iso-8859-1').decode(d);return t.replace(/\0/g,'').trim()}catch{return''}};
async function tags(f){
 const t={title:f.name.replace(/\.[^.]+$/,''),artist:'Unknown Artist',album:'Unknown Album',cover:null};
 try{const h=new Uint8Array(await f.slice(0,10).arrayBuffer());
 if(h[0]==73&&h[1]==68&&h[2]==51){const v=h[3],sz=(h[6]<<21)|(h[7]<<14)|(h[8]<<7)|h[9],b=new Uint8Array(await f.slice(0,10+sz).arrayBuffer());let p=10;
  while(p+10<b.length){const id=String.fromCharCode(...b.slice(p,p+4));if(!/^[A-Z0-9]{4}$/.test(id))break;
   const fs=v==4?((b[p+4]<<21)|(b[p+5]<<14)|(b[p+6]<<7)|b[p+7]):((b[p+4]*16777216)+(b[p+5]<<16)+(b[p+6]<<8)+b[p+7]);if(!fs)break;
   const d=b.slice(p+10,p+10+fs);p+=10+fs;
   if(id=='TIT2')t.title=dec(d.slice(1),d[0])||t.title;
   else if(id=='TPE1')t.artist=dec(d.slice(1),d[0])||t.artist;
   else if(id=='TALB')t.album=dec(d.slice(1),d[0])||t.album;
   else if(id=='APIC'&&!t.cover){const e=d[0];let i=1;while(d[i])i++;const mime=dec(d.slice(1,i),0)||'image/jpeg';i+=2;
    const w=e==1||e==2;if(w){while(i<d.length-1&&(d[i]||d[i+1]))i+=2;i+=2}else{while(d[i])i++;i++}
    if(i<d.length)t.cover=new Blob([d.slice(i)],{type:mime.includes('/')?mime:'image/'+mime})}}}}catch(e){}
 return t}
const dur=f=>new Promise(r=>{const a=new Audio(),u=URL.createObjectURL(f);a.preload='metadata';const x=v=>{URL.revokeObjectURL(u);r(v)};a.onloadedmetadata=()=>x(a.duration);a.onerror=()=>x(0);setTimeout(()=>x(0),5000);a.src=u});
const AUD=/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba)$/i,MIME={mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',flac:'audio/flac',weba:'audio/webm'};
const isAudio=f=>(f.type||'').startsWith('audio/')||AUD.test(f.name);
async function addFiles(all){const files=[...all].filter(isAudio),skipped=all.length-files.length;let n=0,added=0,dup=0,failed=0;
 if(!files.length)return toast('No audio files found');
 for(const f of files){toast(`Adding ${++n} of ${files.length}…`);const key=f.name+f.size;if(S.songs.some(s=>s.key==key)){dup++;continue}
  try{const t=await tags(f),ext=(f.name.split('.').pop()||'').toLowerCase(),type=(f.type||'').startsWith('audio/')?f.type:(MIME[ext]||'audio/mpeg'),blob=f.slice(0,f.size,type);
   const s={id:uid(),key,title:t.title,artist:t.artist,album:t.album,cover:t.cover,dur:await dur(blob),blob,added:Date.now()};await dbPut(s);S.songs.push(s);added++}catch(e){failed++}}
 toast(`Added ${added} song${added==1?'':'s'}`+(dup?` · ${dup} already added`:'')+(skipped?` · skipped ${skipped} non-audio`:'')+(failed?` · ${failed} failed`:''));render()}
/* ---------- helpers ---------- */
const urls=new WeakMap(),u=b=>b?(urls.get(b)||(urls.set(b,URL.createObjectURL(b)),urls.get(b))):'';
const cov=s=>u(s.cv||S.covers[s.album]||s.cover),aArt=a=>art({album:a.name,cover:a.songs.find(x=>x.cover)?.cover});
const art=(s,c='')=>{const x=s&&cov(s);return x?`<img class="art ${c}" src="${x}" alt="" onerror="imgFail(this)">`:`<div class="art ph ${c}">♪</div>`};
function albSort(l){const m=S.set.albSort||'new',nw=a=>Math.max(0,...a.songs.map(x=>x.added||0)),n=(a,b)=>nw(b)-nw(a)||a.name.localeCompare(b.name);
 if(m=='az')return l.sort((a,b)=>a.name.localeCompare(b.name));
 if(m=='old')return l.sort((a,b)=>nw(a)-nw(b)||a.name.localeCompare(b.name));
 if(m=='custom'){const o=S.set.albOrder||[],ix=a=>o.indexOf(a.name);return l.sort((a,b)=>ix(a)-ix(b)||n(a,b))}
 return l.sort(n)}
const pr=l=>{const i=S.pins.indexOf(l.id);return i<0?1e9:i};
const artistSrc=n=>{const b=S.artImgs[n];if(b)return u(b);const w=S.songs.find(x=>x.artist==n&&cov(x));return w?cov(w):''};
const artistArt=(n,c='')=>{const x=artistSrc(n);return x?`<img class="art rd ${c}" src="${x}" alt="" onerror="imgFail(this)">`:`<div class="art ph rd ${c}">${I.person}</div>`};
const libLine=()=>{const c=(n,w)=>`${n} ${w}${n==1?'':'s'}`;return [c(S.songs.length,'song'),c(realAlbums().length,'album'),c(artists().length,'artist'),c(S.lists.length,'playlist')].join(' · ')};
const albums=()=>{const m={};S.songs.forEach(s=>(m[s.album]??=[]).push(s));return Object.entries(m).map(([name,songs])=>{songs.sort((a,b)=>(a.pos??1e9)-(b.pos??1e9)||nc(sk(a),sk(b)));const ar=[...new Set(songs.map(s=>s.artist))];return{name,songs,artist:ar.length==1?ar[0]:'Various artists'}}).sort((a,b)=>a.name.localeCompare(b.name))};
const NOALB='Unknown Album',realAlbums=()=>albSort(albums().filter(a=>a.name!=NOALB));
const lum=h=>{const n=parseInt(h.slice(1),16);return .299*(n>>16)+.587*((n>>8)&255)+.114*(n&255)};
const iconUrl=(c,n)=>{const k=document.createElement('canvas');k.width=k.height=n;const x=k.getContext('2d'),bg='#16151f',o=(r,f)=>{x.fillStyle=f;x.beginPath();x.arc(n/2,n/2,n*r,0,7);x.fill()};x.fillStyle=bg;x.fillRect(0,0,n,n);o(.36,c);o(.14,bg);o(.04,c);return k.toDataURL('image/png')};
let it;function icon(){clearTimeout(it);it=setTimeout(()=>{const c=S.set.icon||S.set.acc,a=iconUrl(c,192),b=iconUrl(c,512),nm=S.set.name;
 ['link[rel=icon]','link[rel=apple-touch-icon]'].forEach(q=>{const l=$(q);if(l)l.href=a});const mt=$('meta[name=apple-mobile-web-app-title]');if(mt)mt.content=nm;
 const root=new URL('.',location.href).href,m={name:nm,short_name:nm,start_url:root,scope:root,display:'standalone',background_color:'#121212',theme_color:'#121212',icons:[{src:a,sizes:'192x192',type:'image/png'},{src:b,sizes:'512x512',type:'image/png',purpose:'any maskable'}]};
 const l=$('link[rel=manifest]');if(l)l.href=URL.createObjectURL(new Blob([JSON.stringify(m)],{type:'application/manifest+json'}));const p=$('#icp');if(p)p.src=a},250)}
const h2r=h=>{const n=parseInt(h.slice(1),16);return[n>>16,(n>>8)&255,n&255]};
const r2h=(r,g,b)=>'#'+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(+x||0))).toString(16).padStart(2,'0')).join('');
const hsv2hex=(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return(v-v*s*Math.max(0,Math.min(k,4-k,1)))*255};return r2h(f(5),f(3),f(1))};
const hex2hsv=h=>{const[r,g,b]=h2r(h).map(x=>x/255),mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);let H=0;if(d){H=mx==r?((g-b)/d+6)%6:mx==g?(b-r)/d+2:(r-g)/d+4;H*=60}return[H,mx?d/mx:0,mx]};
const hsvOf=(k,hex)=>{let c=S.hsv[k];if(!c||hsv2hex(...c)!=hex.toLowerCase())c=S.hsv[k]=hex2hsv(hex);return c};
const svBg=h=>`linear-gradient(to top,#000,#0000),linear-gradient(to right,#fff,#fff0),hsl(${h},100%,50%)`;
const cpHtml=(k,hex)=>{const c=hsvOf(k,hex),rgb=h2r(hex);return `<div class="cp"><div class="sv" data-k="${k}" style="background:${svBg(c[0])}"><i class="kn" style="left:${c[1]*100}%;top:${(1-c[2])*100}%"></i></div><input class="hue" type="range" min="0" max="360" value="${c[0]}" data-k="${k}" aria-label="Hue"><div class="rgb">${['R','G','B'].map((l,i)=>`<label>${l}<input class="ri" type="number" inputmode="numeric" min="0" max="255" value="${rgb[i]}" data-k="${k}" data-c="${i}"></label>`).join('')}</div></div>`};
function cpSet(k,c,hex){hex=hex||hsv2hex(...c);S.hsv[k]=c;S.set[k]=hex;persist();theme();
 const box=$(`.sv[data-k="${k}"]`)?.parentNode;if(!box)return;const sv=$('.sv',box),kn=$('.kn',box),rgb=h2r(hex);sv.style.background=svBg(c[0]);kn.style.left=c[1]*100+'%';kn.style.top=(1-c[2])*100+'%';$('.hue',box).value=c[0];
 box.querySelectorAll('.ri').forEach((i,n)=>{if(document.activeElement!==i)i.value=rgb[n]})}
let drag=null;const mv=e=>{const r=drag.getBoundingClientRect(),k=drag.dataset.k,c=S.hsv[k],q=v=>Math.min(1,Math.max(0,v));cpSet(k,[c[0],q((e.clientX-r.left)/r.width),1-q((e.clientY-r.top)/r.height)])};
document.addEventListener('pointerdown',e=>{const sv=e.target.closest('.sv');if(!sv)return;drag=sv;sv.setPointerCapture(e.pointerId);mv(e)});
document.addEventListener('pointermove',e=>{if(drag)mv(e)});document.addEventListener('pointerup',()=>drag=null);document.addEventListener('pointercancel',()=>drag=null);
const sk=s=>s.sk??s.title;
const nc=(x,y)=>x.localeCompare(y,undefined,{numeric:true});
const themeBg=()=>({dark:'#121212',amoled:'#000000',light:'#f5f5f7'})[S.set.theme]||'#f5f5f7';
function theme(){const t=S.set,r=document.documentElement.style;
 const P={dark:['#121212','#fff','#b3b3b3','#1f1f1f'],amoled:['#000','#fff','#a0a0a0','#141414'],light:['#f5f5f7','#111','#666','#fff']};
 let th=(P[t.theme]||P.light).slice(),bg=th[0],bg2=bg,dark=t.theme!='light';
 if(t.bg){bg=t.bg;const lt=lum(bg)>140;dark=!lt;th=[bg,lt?'#111':'#fff',lt?'#555':'#b3b3b3',`color-mix(in srgb,${bg} ${lt?94:90}%,${lt?'#000':'#fff'})`];bg2=t.bgm=='gradient'&&t.bg2?t.bg2:bg}
 ['--bg','--fg','--mut','--card'].forEach((k,i)=>r.setProperty(k,th[i]));r.setProperty('--bg2',bg2);r.setProperty('--page',bg2!=bg?`linear-gradient(160deg,${bg},${bg2})`:bg);
 r.setProperty('--acc',t.acc);r.setProperty('--onacc',lum(t.acc)>150?'#000':'#fff');r.setProperty('--r',t.round+'px');r.setProperty('--cols',t.cols);r.setProperty('--bo',(t.bo||0)+'px');
 r.setProperty('--sb',dark?'#ffffff40':'#0000004d');r.colorScheme=dark?'dark':'light';document.title=t.name;$('meta[name=theme-color]').content=bg;icon()}
/* ---------- playback ---------- */
const au=new Audio();au.preload='auto';try{navigator.audioSession.type='playback'}catch{}
let curUrl='',seeking=false,fails=0,lastT=0,pc=null,logDirty=false,lastSave=0,lastState=0,startAt=0,startToast=false;const LONG=600;
const safePlay=()=>{let p;try{p=au.play()}catch(e){return failTrack()}
 if(p&&p.catch)p.catch(err=>{const n=err&&err.name;if(n=='AbortError')return;if(n=='NotAllowedError'){S.playing=false;$$('.pp').forEach(b=>b.innerHTML=I.play);toast('Tap play to resume');return}failTrack()})};
function failTrack(){const s=cur();fails++;toast(`Couldn't play ${s?s.title:'that song'}`);if(S.queue.length>1&&fails<S.queue.length)next(true)}
function play(list,i){S.queue=list.map(s=>s.id);S.qi=i;fails=0;load()}
function load(id){const s=by(id||S.queue[S.qi]);if(!s)return;S.cur=s.id;lastT=0;pc={id:s.id,acc:0,done:false};
 const rp=S.pos[s.id];startAt=rp&&(s.dur||0)>=LONG&&rp<(s.dur||1e9)-10?rp:0;startToast=!!startAt;
 const c=S.counts[s.id]??={n:0,t:0};c.t=Date.now();logDirty=true;
 const old=curUrl;curUrl=URL.createObjectURL(s.blob);au.src=curUrl;au.defaultPlaybackRate=au.playbackRate=S.set.speed||1;if(old)URL.revokeObjectURL(old);safePlay();
 try{media()}catch(e){}try{render()}catch(e){}}
function track(){if(au.paused||!pc)return;const t=au.currentTime,d=t-lastT;lastT=t;
 if(S.sleep&&S.sleep.at&&Date.now()>=S.sleep.at){S.sleep=null;au.pause();toast('Sleep timer finished');return}
 if(Date.now()-lastState>5000){lastState=Date.now();saveState()}
 if(d<=0||d>2)return;pc.acc+=d;
 const day=new Date().toLocaleDateString('en-CA'),e=((S.log[day]??={})[pc.id]??={s:0,p:0});e.s+=d/(au.playbackRate||1);
 if(!pc.done&&pc.acc>=Math.min(30,(au.duration||60)/2)){pc.done=true;e.p++;(S.counts[pc.id]??={n:0,t:0}).n++}logDirty=true;if(Date.now()-lastSave>15000)saveLog()}
function saveLog(){if(!logDirty)return;logDirty=false;lastSave=Date.now();const k=Object.keys(S.log).sort();while(k.length>120)delete S.log[k.shift()];kvSet('log',S.log);kvSet('counts',S.counts)}
function saveState(){if(!S.cur)return;const s=cur();if(s&&(s.dur||au.duration||0)>=LONG){S.pos[S.cur]=au.currentTime;kvSet('pos',S.pos)}
 kvSet('resume',{q:S.queue.slice(0,500),qi:S.qi,id:S.cur,t:au.currentTime,shuf:S.shuf,rep:S.rep})}
const flush=()=>{saveLog();saveState()};
function next(auto){while(S.up.length){const id=S.up.shift();if(by(id)){load(id);return}}
 const n=S.queue.length;if(!n)return;
 if(S.shuf&&n>1){let k;do k=Math.floor(Math.random()*n);while(k==S.qi);S.qi=k}
 else if(S.qi+1>=n){if(S.rep==1||!auto)S.qi=0;else{au.pause();au.currentTime=0;return}}else S.qi++;load()}
function prev(){if(au.currentTime>3){au.currentTime=0;return}S.qi=(S.qi-1+S.queue.length)%S.queue.length;load()}
const toggle=()=>{if(!S.cur)return;au.paused?safePlay():au.pause()};
au.onended=()=>{flush();delete S.pos[S.cur];kvSet('pos',S.pos);if(S.sleep&&S.sleep.eos){S.sleep=null;toast('Sleep timer finished');return}if(S.rep==2){lastT=0;pc={id:S.cur,acc:0,done:false};au.currentTime=0;safePlay()}else next(true)};
au.onerror=()=>{if(S.cur&&au.getAttribute('src'))failTrack()};au.onplaying=()=>{fails=0};
au.onloadedmetadata=()=>{const s=cur();if(s&&!s.dur&&au.duration){s.dur=au.duration;dbPut(s)}if(startAt){au.currentTime=startAt;if(startToast)toast(`Resuming at ${fmt(startAt)}`);startAt=0;startToast=false}};
au.onplay=au.onpause=()=>{S.playing=!au.paused;if(au.paused)flush();$$('.eq').forEach(e=>e.classList.toggle('go',S.playing));$$('.pp').forEach(b=>b.innerHTML=S.playing?I.pause:I.play);if('mediaSession' in navigator)navigator.mediaSession.playbackState=S.playing?'playing':'paused'};
au.ontimeupdate=()=>{track();const p=au.duration?au.currentTime/au.duration:0,sk=$('#seek');if(sk&&!seeking)sk.value=p*1000;if($('#tc'))$('#tc').textContent=fmt(au.currentTime);if($('#td'))$('#td').textContent=fmt(au.duration);if($('#mp'))$('#mp').style.width=p*100+'%';
 try{if(au.duration)navigator.mediaSession.setPositionState({duration:au.duration,position:au.currentTime,playbackRate:au.playbackRate})}catch{}};
const artCache=new WeakMap();
async function artData(b){if(!b)return null;if(artCache.has(b))return artCache.get(b);try{const bm=await createImageBitmap(b),k=Math.min(1,512/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',.85);artCache.set(b,d);return d}catch{return null}}
function media(){const s=cur();if(!s||!('mediaSession' in navigator))return;
 const put=a=>{try{navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:s.artist,album:s.album,artwork:a})}catch{}};
 put([{src:iconUrl(S.set.icon||S.set.acc,512),sizes:'512x512',type:'image/png'}]);
 artData(s.cv||S.covers[s.album]||s.cover).then(d=>{if(d&&S.cur==s.id)put([{src:d,sizes:'512x512',type:'image/jpeg'}])})}
function mediaInit(){if(!('mediaSession' in navigator))return;const h=(a,f)=>{try{navigator.mediaSession.setActionHandler(a,f)}catch{}};
 h('play',()=>safePlay());h('pause',()=>au.pause());h('previoustrack',prev);h('nexttrack',()=>next(false));
 h('seekto',e=>{au.currentTime=e.seekTime});h('seekbackward',e=>{au.currentTime=Math.max(0,au.currentTime-(e.seekOffset||10))});h('seekforward',e=>{au.currentTime+=e.seekOffset||10});h('stop',()=>{au.pause();au.currentTime=0})}
/* ---------- views ---------- */
const rows=(songs,x,edit)=>{S.ctx=songs;return songs.map((s,i)=>{const on=s.id==S.cur,k=S.sel&&S.sel.has(s.id),
 lead=S.sel?`<span class="ck ${k?'on':''}">${k?I.check:''}</span>`:'',
 tail=S.reorder?`<button class="dh" data-id="${s.id}" aria-label="Drag to reorder" title="Drag to reorder">${I.grip}</button>`:S.sel?'':edit?`<span class="du">${I.edit}</span>`:`<span class="du">${s.dur?fmt(s.dur):''}</span><button class="mb" data-a="menu" data-id="${s.id}" aria-label="Song options">${I.dots}</button>`,
 act=S.reorder?'':S.sel?'data-a="tog"':edit?'data-a="songedit"':'data-a="play"';
 return `<div class="row ${on?'on':''}" ${act} data-i="${i}" data-id="${s.id}">${lead}<div class="aw">${art(s)}${on?`<span class="eq ${S.playing?'go':''}"><i></i><i></i><i></i></span>`:''}</div><div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}${x?'':' · '+esc(s.album)}</span></div>${tail}</div>`}).join('')};
const emptyMsg=`<div class="empty"><div class="eico">♪</div><h2>Your library is empty</h2><p>Add MP3s from your device, or import a backup.</p><div class="btns" style="justify-content:center"><button class="pri" data-a="add">${I.plus}Add music</button><button class="sec" data-a="importBox">Import backup</button></div></div>`;
const SMART={recent:['Recently added',I.star],most:['Most played',I.trend],played:['Recently played',I.clock]};
const smartSongs=k=>{const A=[...S.songs],c=id=>S.counts[id]||{n:0,t:0};
 if(k=='recent')return A.sort((a,b)=>(b.added||0)-(a.added||0)).slice(0,50);
 if(k=='most')return A.filter(s=>c(s.id).n>0).sort((a,b)=>c(b.id).n-c(a.id).n).slice(0,50);
 return A.filter(s=>c(s.id).t).sort((a,b)=>c(b.id).t-c(a.id).t).slice(0,50)};
const listSongs=l=>l=='liked'?S.liked.map(by).filter(Boolean):l.startsWith('smart:')?smartSongs(l.slice(6)):(S.lists.find(x=>x.id==l)?.ids||[]).map(by).filter(Boolean);
const tools=(x='',ro=true,az=false)=>S.sel?'':S.reorder?`<div class="chips"><button class="chip acc" data-a="reorderDone">${I.check}Done</button>${az?`<button class="chip" data-a="sortaz">${I.sort}Sort A–Z</button>`:''}</div>`:`<div class="chips"><button class="chip" data-a="selStart">${I.sel}Select songs</button>${ro?`<button class="chip" data-a="reorder">${I.sort}Reorder</button>`:''}${x}</div>`;
function listHtml(){if(S.tab=='custom')return czListHtml();const q=S.q.toLowerCase(),m=s=>!q||(s.title+s.artist+s.album).toLowerCase().includes(q),
 none='<div class="empty">Nothing matches your search.</div>',sc=n=>`${n} song${n==1?'':'s'}`;
 if(S.album!=null){const a=albums().find(x=>x.name==S.album);if(!a){S.album=null;return listHtml()}const mins=Math.max(1,Math.round(a.songs.reduce((t,s)=>t+(s.dur||0),0)/60));
  return `<div class="hero">${aArt(a)}<div class="hm"><h2>${esc(a.name)}</h2><span>${esc(a.artist)} · ${sc(a.songs.length)} · ${mins} min</span><div class="btns"><button class="pri" data-a="playall">${I.play}Play</button><button class="sec" data-a="shufplay">${I.shuf}Shuffle</button><button class="sec" data-a="albumPl">${I.plusList}Playlist</button><button class="sec" data-a="editAlbum">${I.edit}Edit</button></div></div></div>`+rows(a.songs,1)}
 if(S.artist!=null){const a=artists().find(x=>x.name==S.artist);if(!a){S.artist=null;return listHtml()}
  const als=realAlbums().filter(x=>x.songs.some(y=>y.artist==a.name)),mins=Math.max(1,Math.round(a.songs.reduce((t,y)=>t+(y.dur||0),0)/60));S.alb=als;
  const top=`<div class="hero">${artistArt(a.name)}<div class="hm"><h2>${esc(a.name)}</h2><span>${sc(a.songs.length)}${als.length?' · '+als.length+' album'+(als.length==1?'':'s'):''} · ${mins} min</span><div class="btns"><button class="pri" data-a="playall">${I.play}Play</button><button class="sec" data-a="shufplay">${I.shuf}Shuffle</button><button class="sec" data-a="artistPl">${I.plusList}Playlist</button><button class="sec" data-a="editArtist">${I.edit}Edit</button></div></div></div>`;
  return top+(als.length?`<h3 class="sh">Albums</h3><div class="grid">`+als.map((x,i)=>`<button class="card" data-a="album" data-i="${i}">${aArt(x)}<b>${esc(x.name)}</b><span>${sc(x.songs.length)}</span></button>`).join('')+`</div>`:'')+`<h3 class="sh">Songs</h3>`+rows([...a.songs].sort((x,y)=>nc(sk(x),sk(y))),0)}
 if(S.list!=null){const sm=S.list.startsWith('smart:'),ss=listSongs(S.list),custom=!sm&&S.list!='liked';return `<div class="btns"><button class="pri" data-a="playall">${I.play}Play</button><button class="sec" data-a="shufplay">${I.shuf}Shuffle</button><button class="sec" data-a="pinList">${I.pin}${S.pins.includes(S.list)?'Unpin':'Pin'}</button>${custom?`<button class="sec" data-a="editList">${I.edit}Edit</button>`:''}</div>`+(rows(ss,1)||`<div class="empty">Nothing here yet.</div>`)}
 if(!S.songs.length)return emptyMsg;
 if(S.tab=='lists'){
  const pls=[{id:'liked',n:'Liked songs',sub:sc(S.liked.filter(by).length),ph:`<div class="art ph acc">${I.heart}</div>`},
   ...Object.entries(SMART).map(([k,v])=>({id:'smart:'+k,n:v[0],sub:sc(smartSongs(k).length),ph:`<div class="art ph acc">${v[1]}</div>`})),
   ...S.lists.map(l=>({id:l.id,n:l.name,sub:sc(l.ids.filter(by).length),ph:art(listSongs(l.id)[0])}))].filter(p=>!q||p.n.toLowerCase().includes(q));
  const cd=p=>`<button class="card" data-a="openList" data-id="${p.id}">${p.ph}${S.pins.includes(p.id)?`<i class="pinb">${I.pin}</i>`:''}<b>${esc(p.n)}</b><span>${p.sub}</span></button>`,
   pn=S.pins.map(id=>pls.find(p=>p.id==id)).filter(Boolean),rest=pls.filter(p=>!S.pins.includes(p.id)),
   nw=q?'':`<button class="card" data-a="newPlaylistHere"><div class="art ph newp">${I.plus}</div><b>New playlist</b><span>&nbsp;</span></button>`;
  if(!pls.length&&q)return none;
  return (pn.length?`<h3 class="sh first">Pinned</h3><div class="grid">${pn.map(cd).join('')}</div><h3 class="sh">All playlists</h3>`:'')+`<div class="grid">${rest.map(cd).join('')+nw}</div>`}
 if(S.tab=='albums'&&S.av=='artists'){S.arts=artists().filter(a=>!q||a.name.toLowerCase().includes(q));
  return S.arts.length?`<div class="agrid">`+S.arts.map((a,i)=>`<button class="ac" data-a="artist" data-i="${i}">${artistArt(a.name)}<div class="t"><b>${esc(a.name)}</b><span>${sc(a.songs.length)}</span></div></button>`).join('')+`</div>`:q?none:`<div class="empty"><div class="eico">${I.person}</div><h2>No artists yet</h2><p>Songs with an artist name show up here.</p></div>`}
 if(S.tab=='albums'){S.alb=realAlbums().filter(a=>!q||(a.name+a.artist).toLowerCase().includes(q));
  if(!S.alb.length)return q?none:`<div class="empty"><div class="eico">${I.alb}</div><h2>No albums yet</h2><div class="btns" style="justify-content:center"><button class="pri" data-a="newAlbum">${I.plus}New album</button></div></div>`;
  return `<div class="grid">`+S.alb.map((a,i)=>`<button class="card" data-a="album" data-i="${i}">${aArt(a)}<b>${esc(a.name)}</b><span>${esc(a.artist)} · ${sc(a.songs.length)}</span></button>`).join('')+`</div>`}
 return rows([...S.songs].filter(m).sort((a,b)=>nc(sk(a),sk(b))))||none}
function settingsHtml(){const t=S.set,seg=(a,o,v)=>`<div class="seg">${o.map(([k,l])=>`<button class="${v==k?'on':''}" data-a="${a}" data-v="${k}">${l}</button>`).join('')}</div>`,
 tg=(id,l,on)=>`<div class="st tgr"><label for="${id}">${l}</label><label class="tg"><input type="checkbox" id="${id}" ${on?'checked':''}><span></span></label></div>`;
 return `<div class="set"><div class="pv"><div class="pa">♪</div><div class="t"><b id="pvn">${esc(t.name)}</b><span>Preview of your look</span></div><div class="pb">${I.play}</div></div>
 <div class="sg"><section><h3>Appearance</h3>
  <div class="st"><label for="sn">App name</label><input type="text" id="sn" value="${esc(t.name)}" maxlength="24"></div>
  <div class="st"><label>Theme</label>${seg('theme',[['light','Light'],['dark','Dark'],['amoled','Pure black']],t.bg?'':t.theme)}</div>
  <div class="st"><label>Accent color</label>${cpHtml('acc',t.acc)}</div></section>
 <section><h3>Background</h3>${tg('bgon','Custom background color',!!t.bg)}
  ${t.bg?`<div class="st">${cpHtml('bg',t.bg)}</div><div class="st"><label>Style</label>${seg('bgm',[['solid','Solid'],['gradient','Gradient']],t.bgm)}</div>${t.bgm=='gradient'?`<div class="st"><label>Gradient to</label>${cpHtml('bg2',t.bg2||t.bg)}</div>`:''}`:''}
  ${tg('bl','Blurred artwork behind the player',t.blur)}</section>
 <section><h3>App icon</h3><div class="st"><label>Preview <img id="icp" alt="" src="${iconUrl(t.icon||t.acc,96)}"></label></div>
  ${tg('im','Match accent color',!t.icon)}${t.icon?`<div class="st">${cpHtml('icon',t.icon)}</div>`:''}</section>
 <section><h3>Layout</h3>
  <div class="st"><label>Grid columns</label>${seg('cols',[[2,'2'],[3,'3']],t.cols)}</div>
  <div class="st"><label for="rd">Corner roundness <span id="rdv">${t.round}</span></label><input type="range" id="rd" min="0" max="28" value="${t.round}"></div>
  <div class="st"><label for="bo">Tab bar position <span id="bov">${t.bo} px</span></label><input type="range" id="bo" min="0" max="80" step="2" value="${t.bo}"></div></section>
 <section><h3>Library</h3><p class="sm" id="stor">${libLine()}</p>
  <div class="bl"><button class="pri" data-a="add">${I.plus}Add music</button><button class="sec" data-a="export">Export</button><button class="sec" data-a="importBox">Import</button></div></section>
 <section class="dz"><h3>Danger zone</h3><div class="bl"><button class="danger" data-a="clearLog">Clear history</button><button class="danger" data-a="wipe">Delete everything</button></div></section></div></div>`}
function render(){
 if(S.tab=='custom'&&S.cz=='album'&&!albums().some(a=>a.name==S.czAlbum))S.cz='albums';
 if(S.tab=='custom'&&(S.cz=='pick'||S.cz=='plpick')&&!S.sel)S.sel=new Set();
 if(S.tab=='custom'&&S.cz=='plist'&&!S.lists.some(x=>x.id==S.czList))S.cz='playlists';
 const m=$('#main'),sc=m?m.scrollTop:0,s=cur(),b=S.set.blur&&s&&cov(s),cz=S.tab=='custom'?S.cz:null;
 const T={songs:['Songs',I.song],lists:['Playlists',I.list],albums:['Albums',I.alb],stats:['Stats',I.chart],custom:['Edit',I.edit],set:['Settings',I.gear]};
 const detail=S.album!=null||S.list!=null||S.artist!=null,deep=detail||!!cz,lib=!deep&&(S.tab=='lists'||S.tab=='albums'||S.tab=='songs'),n=S.sel?S.sel.size:0,
  lname=l=>l=='liked'?'Liked songs':l.startsWith('smart:')?SMART[l.slice(6)][0]:S.lists.find(x=>x.id==l)?.name||'',
  title=cz?({albums:'Albums',artists:'Artists',songs:'Songs',album:S.czAlbum,pick:'New album',playlists:'Playlists',plist:(S.lists.find(x=>x.id==S.czList)||{}).name,plpick:'Add songs'})[cz]:S.album!=null?S.album:S.artist!=null?S.artist:S.list!=null?lname(S.list):S.tab=='albums'&&S.av=='artists'?'Artists':T[S.tab][0];
 const head=S.sel?`<div class="ht"><h1>${n?n+' selected':'Select songs'}</h1></div><button class="chip" data-a="selAll">Select all</button><button class="chip acc" data-a="selCancel">Done</button>`
  :`${deep?`<button class="ib" data-a="back" aria-label="Back">${I.back}</button>`:''}<div class="ht">${deep?'':`<small class="eb">${esc(S.set.name)}</small>`}<h1>${esc(title)}</h1></div>${lib?`<button class="chip" data-a="export">Export</button><button class="pill" data-a="add" aria-label="Add music">${I.plus}<span>Add music</span></button>`:''}`;
 const sb=(a,i,l,c='')=>`<button class="${c}" data-a="${a}" ${n?'':'disabled'}>${i}<span>${l}</span></button>`;
 const bar=S.sel?(cz=='pick'?`<div class="sbar one"><button class="pri" data-a="grpOpen" ${n?'':'disabled'}>${I.plus}${n?`Group ${n} song${n==1?'':'s'} as album`:'Pick songs for the album'}</button></div>`:cz=='plpick'?`<div class="sbar one"><button class="pri" data-a="plpickGo" ${n?'':'disabled'}>${I.plus}${n?(S.plTarget?`Add ${n} song${n==1?'':'s'} to playlist`:`Create playlist with ${n} song${n==1?'':'s'}`):'Pick songs'}</button></div>`:`<div class="sbar">${sb('selEdit',I.edit,'Edit')}${sb('selList',I.plusList,'Playlist')}${S.tab=='custom'?(cz=='plist'?sb('plRm',I.close,'Remove'):sb('grpOpen',I.alb,'Album')):''}${sb('selClean',I.wand,'Clean')}${sb('selDel',I.trash,'Delete','red')}</div>`)
  :s?`<div class="mini" data-a="full">${art(s)}<div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div><button class="pp" data-a="pp" aria-label="Play or pause">${S.playing?I.pause:I.play}</button><button data-a="next" aria-label="Next song">${I.next}</button><div id="mp"></div></div>`:'';
 const showSearch=S.tab=='custom'?['albums','artists','songs','pick','plpick','playlists'].includes(cz)&&!(S.reorder&&cz=='albums'):!(detail||!S.songs.length),
  search=showSearch?`<div class="tb"><input class="q" id="q" type="search" placeholder="Search" value="${esc(S.q)}"></div>`:'';
 const avt=S.tab=='albums'&&!deep&&S.songs.length?`<div class="chips"><button class="chip ${S.av!='artists'?'acc':''}" data-a="av" data-v="albums">${I.alb}Albums</button><button class="chip ${S.av=='artists'?'acc':''}" data-a="av" data-v="artists">${I.person}Artists</button></div>`:'';
 const body=S.tab=='set'?settingsHtml():S.tab=='stats'?statsHtml():S.tab=='custom'&&(!cz||cz=='album'||cz=='plist')?customHtml():search+avt+`<div id="list">${listHtml()}</div>`;
 $('#app').innerHTML=`<header>${head}</header><main id="main">${body}</main>${bar}
 <nav><div class="brand">${esc(S.set.name)}</div>${Object.entries(T).map(([k,[l,i]])=>`<button class="${S.tab==k?'on':''}" data-a="tab" data-v="${k}">${i}${l}</button>`).join('')}</nav>
 ${S.full&&s?fullHtml(s,b):''}${S.exp?expHtml():''}${S.dup?dupHtml():''}${S.sheet?sheetHtml():''}`;
 const nm=$('#main');if(nm)nm.scrollTop=sc;au.ontimeupdate();
 if(S.tab=='set')navigator.storage?.estimate?.().then(e=>{const x=$('#stor');if(x)x.textContent=`${libLine()} · ${(e.usage/1048576).toFixed(0)} MB used`})}
const fullHtml=(s,b)=>`<div class="full">${b?`<div class="fbg" style="background-image:url('${cov(s)}')"></div>`:''}<div class="fin"><div class="ftop"><button class="ib" data-a="full" aria-label="Close player">${I.down}</button><span class="sp1"></span><button class="chip" data-a="speed" aria-label="Playback speed">${S.set.speed||1}×</button><button class="ib ${S.sleep?'act':''}" data-a="sleep" aria-label="Sleep timer">${I.moon}</button><button class="ib" data-a="queue" aria-label="Queue">${I.list}</button></div>${art(s)}
 <div class="ft"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div><button data-a="like" class="${S.liked.includes(s.id)?'on':''}" style="${S.liked.includes(s.id)?'color:var(--acc)':''}" aria-label="Like">${I.heart}</button></div>
 <input type="range" id="seek" min="0" max="1000" value="0" aria-label="Seek"><div class="tm"><span id="tc">0:00</span><span id="td">0:00</span></div>
 <div class="ctl"><button data-a="shuf" class="${S.shuf?'on':''}" aria-label="Shuffle">${I.shuf}</button><button data-a="prev" aria-label="Previous">${I.prev}</button><button class="big pp" data-a="pp" aria-label="Play or pause">${S.playing?I.pause:I.play}</button><button data-a="next" aria-label="Next">${I.next}</button><button data-a="rep" class="${S.rep?'on':''}" aria-label="Repeat">${I.rep}${S.rep==2?'<small style="position:absolute;margin:-8px 0 0 -8px;color:var(--acc)">1</small>':''}</button></div></div></div>`;
const expHtml=()=>`<div class="ov"><div class="hd"><button class="ib" data-a="closeExp" aria-label="Close">${I.back}</button><h2>Export songs</h2><button class="sec" data-a="expAll">${S.exp.size==S.songs.length?'Clear':'Select all'}</button></div>
 <div class="list">${[...S.songs].sort((a,b)=>a.album.localeCompare(b.album)||nc(sk(a),sk(b))).map(s=>`<label class="row i" style="color:var(--fg);font-size:16px;margin:0"><input type="checkbox" data-id="${s.id}" ${S.exp.has(s.id)?'checked':''}>${art(s)}<div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)} · ${esc(s.album)} · ${(s.blob.size/1048576).toFixed(1)} MB</span></div></label>`).join('')||emptyMsg}</div>
 <div class="foot"><small id="ec">${S.exp.size} selected</small><div class="btns" style="margin-top:8px"><button class="pri" data-a="expBox">Backup file</button><button class="sec" data-a="expMp3">Plain MP3s</button></div>
 <label class="i" style="display:flex;gap:8px;align-items:center;color:var(--mut);font-size:13px;margin:6px 0 0"><input type="checkbox" id="exs" checked> Include my settings</label>
 <label class="i" style="display:flex;gap:8px;align-items:center;color:var(--mut);font-size:13px;margin:6px 0 0"><input type="checkbox" id="exh" checked> Include listening history (stats)</label>
 <small><b>Backup file</b> keeps everything: your edited titles, artists and albums, album order, album and song covers, artist images, playlists (with pins, even empty ones) and liked songs. Import it on any device in Settings.<br><b>Plain MP3s</b> are just the audio files: no playlists, covers, artist images or edits.</small></div></div>`;
function sheetHtml(){const h=S.sheet;let b='';
 const act=(a,i,l,c='')=>`<button class="act ${c}" data-a="${a}">${i}<span>${l}</span></button>`,
  dl=`<datalist id="albs">${realAlbums().map(a=>`<option value="${esc(a.name)}">`).join('')}</datalist><datalist id="arts">${artists().map(a=>`<option value="${esc(a.name)}">`).join('')}</datalist>`;
 if(h.t=='song'){const s=by(h.id),inList=S.list&&S.list!='liked';b=`<h2>${esc(s.title)}</h2><p class="note">${esc(s.artist)}</p><div class="acts">${act('playnext',I.next,'Play next')}${act('addq',I.plusList,'Add to queue')}${act('likeSheet',I.heart,S.liked.includes(s.id)?'Remove from liked songs':'Add to liked songs')}${act('addpl',I.plusList,'Add to playlist')}${s.artist&&s.artist!=NOART?act('goArtist',I.person,'Go to artist'):''}${s.album!=NOALB?act('goAlbum',I.alb,'Go to album'):''}${inList?act('rmpl',I.list,'Remove from this playlist'):''}</div>`}
 if(h.t=='songedit'){const s=by(h.id);b=`<h2>Edit song</h2><div class="sed">${art(s)}<div class="sbt"><button class="sec" data-a="songCover">${I.img}Change cover</button>${s.cv?`<button class="sec" data-a="songCoverReset">Use album cover</button>`:''}</div></div><label>Title</label><input id="e1" value="${esc(s.title)}"><label>Artist</label><input id="e2" list="arts" value="${esc(s.artist)}"><label>Album</label><input id="e3" list="albs" value="${esc(s.album)}">${dl}
  <button class="pri block" data-a="saveSong">Save changes</button><div class="acts">${act('delSong',I.trash,'Delete song','red')}</div>`}
 if(h.t=='multi')b=`<h2>Edit ${S.sel.size} songs</h2><label>Artist</label><input id="e2" list="arts" placeholder="Keep each song's artist"><label>Album</label><input id="e3" list="albs" placeholder="Keep each song's album">${dl}
  <button class="pri block" data-a="saveMulti">Save changes</button><div class="acts">${act('selClean',I.wand,'Clean up titles')}${act('multiCover',I.img,'Change cover')}${act('multiCoverReset',I.img,'Remove custom covers')}</div>`;
 if(h.t=='artist'){const has=!!S.artImgs[h.n];b=`<h2>Edit artist</h2><div class="edcover" style="margin-bottom:14px">${artistArt(h.n)}<div class="btns" style="justify-content:center"><button class="sec" data-a="artPick">${I.img}${has?'Change image':'Add image'}</button>${has?`<button class="sec" data-a="artReset">Remove image</button>`:''}</div></div><label>Artist name</label><input id="e1" value="${esc(h.n)}"><button class="pri block" data-a="saveArtist">Save changes</button>`}
 if(h.t=='queue'){S.up=S.up.filter(by);const s=cur(),up=S.up.map((id,i)=>[i,by(id)]),nx=[];for(let i=S.qi+1;i<S.queue.length&&nx.length<40;i++){const x=by(S.queue[i]);if(x)nx.push([i,x])};
  const qr=(x,i,a,r)=>`<div class="row" data-a="${a}" data-i="${i}">${art(x)}<div class="t"><b>${esc(x.title)}</b><span>${esc(x.artist)}</span></div><button class="mb" data-a="${r}" data-i="${i}" aria-label="Remove">${I.close}</button></div>`;
  b=`<h2>Queue</h2>${s?`<h3 class="sh first">Now playing</h3><div class="row on">${art(s)}<div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div></div>`:''}${up.length?`<h3 class="sh">Playing next</h3>`+up.map(([i,x])=>qr(x,i,'qjumpu','qrmu')).join(''):''}${nx.length?`<h3 class="sh">Next from queue</h3>`+nx.map(([i,x])=>qr(x,i,'qjump','qrm')).join(''):''}${!up.length&&!nx.length?'<div class="empty">Nothing queued.</div>':`<div class="acts">${act('qclear',I.trash,'Clear queue','red')}</div>`}`}
 if(h.t=='sleep'){const left=S.sleep&&S.sleep.at?Math.max(1,Math.round((S.sleep.at-Date.now())/60000)):0,on=S.sleep&&S.sleep.at;b=`<h2>Sleep timer</h2>${S.sleep?`<p class="note">${S.sleep.eos?'Pausing at the end of this song.':`Pausing in about ${left} min.`}</p>`:''}
  <div class="qk"><button class="chip" data-a="sleepSet" data-v="15">15m</button><button class="chip" data-a="sleepSet" data-v="30">30m</button><button class="chip ${S.sleep&&S.sleep.eos?'on':''}" data-a="sleepEos" aria-label="End of this song">Song</button></div>
  <div class="dialw"><div class="dial" tabindex="0" role="slider" aria-label="Minutes until pause" aria-valuemin="${SLP.min}" aria-valuemax="${SLP.max}" aria-valuenow="${h.m}">${dialSvg(h.m)}<div class="dc"><b id="dm">${h.m}</b><span>min</span><small id="de">${dialEnd(h.m)}</small></div></div></div>
  <div class="dfine"><button class="chip" data-a="dstep" data-v="-1" aria-label="One minute less">−1 min</button><button class="chip" data-a="dstep" data-v="1" aria-label="One minute more">+1 min</button></div>
  <button class="pri block" data-a="sleepGo">${on?'Update timer':'Start timer'}</button>${S.sleep?`<div class="acts">${act('sleepOff',I.close,'Turn off timer','red')}</div>`:''}`}
 if(h.t=='clean'){const ch=cleanPlan(h.ids,h.o),opt=(k,l)=>`<div class="st tgr"><label for="cl_${k}">${l}</label><label class="tg"><input type="checkbox" id="cl_${k}" data-cl="${k}" ${h.o[k]?'checked':''}><span></span></label></div>`;
  b=`<h2>Clean up titles</h2>${opt('num','Remove leading numbers (1 - )')}${opt('tag','Remove (Official Video) style tags')}${opt('und','Underscores to spaces')}${opt('split','Split "Artist - Title" if artist is unknown')}
  <p class="note" style="margin-top:6px">${ch.length} of ${h.ids.length} title${h.ids.length==1?'':'s'} will change</p><div class="pvl">${ch.slice(0,6).map(x=>`<div><s>${esc(x.s.title)}</s><b>${esc(x.title)}</b>${x.artist!=x.s.artist?`<span>· ${esc(x.artist)}</span>`:''}</div>`).join('')}</div>
  <button class="pri block" data-a="cleanApply" ${ch.length?'':'disabled'}>Apply to ${ch.length} title${ch.length==1?'':'s'}</button>`}
 if(h.t=='group')b=`<h2>Group as album</h2><label for="g1">Album name</label><input id="g1" list="albs" placeholder="Album name" autocomplete="off"><label for="g2">Artist (optional)</label><input id="g2" list="arts" placeholder="Keep each song's artist" autocomplete="off">${dl}
  <button class="pri block" data-a="grpSave">Save album</button>${S.cz=='album'?`<div class="acts">${act('grpRemove',I.close,'Remove from album')}</div>`:''}`;
 if(h.t=='plalbum'){const als=realAlbums();b=`<h2>Add album to playlist</h2>${als.length?`<div class="acts">`+als.map(a=>`<button class="act" data-a="plalbumGo" data-n="${esc(a.name)}">${I.alb}<span>${esc(a.name)} · ${a.songs.length} song${a.songs.length==1?'':'s'}</span></button>`).join('')+`</div>`:'<div class="empty">No albums yet.</div>'}`}
 if(h.t=='add')b=`<h2>Add music</h2><div class="acts">${act('addFiles',I.song,'Choose music files')}${act('addFolder',I.folder,'Choose a folder')}</div>`;
 if(h.t=='pl')b=`<h2>${esc(h.lbl||'Add to playlist')}</h2><div class="acts">${S.lists.map(l=>`<button class="act" data-a="pladd" data-id="${l.id}">${I.list}<span>${esc(l.name)}</span></button>`).join('')}${act('plnew',I.plus,'New playlist')}</div>`;
 return `<div class="bd" data-a="close"><div class="sheet">${b}</div></div>`}
const NOART='Unknown Artist';
const CLOPT=()=>({num:true,tag:true,und:true,split:false});
function cleanTitle(s,o){let t=s.title,a=s.artist;if(o.und)t=t.replace(/_/g,' ');if(o.num)t=t.replace(/^\s*\d{1,3}\s*[-–.)_:]\s*/,'');
 if(o.tag)t=t.replace(/\s*[\(\[][^\)\]]*(official|lyric|audio|video|visuali[sz]er|hd|hq|4k|remaster)[^\)\]]*[\)\]]/gi,'');
 t=t.replace(/\s+/g,' ').trim();if(o.split&&(!a||a==NOART)){const m=t.match(/^(.{2,}?)\s+[-–]\s+(.{2,})$/);if(m){a=m[1].trim();t=m[2].trim()}}
 return{title:t||s.title,artist:a}}
const cleanPlan=(ids,o)=>ids.map(by).filter(Boolean).map(s=>({s,...cleanTitle(s,o)})).filter(x=>x.title!=x.s.title||x.artist!=x.s.artist);
function findDups(){const n=s=>(s||'').toLowerCase().replace(/[^a-z0-9]+/g,''),m1={},m2={},seen=new Set(),g=[];
 S.songs.forEach(s=>{if(n(s.title))(m1[n(s.title)+'|'+n(s.artist)]??=[]).push(s)});
 for(const l of Object.values(m1))if(l.length>1){g.push({why:'Same title and artist',l});l.forEach(s=>seen.add(s.id))}
 S.songs.forEach(s=>{if(!seen.has(s.id))(m2[s.blob.size+'|'+Math.round(s.dur||0)]??=[]).push(s)});
 for(const l of Object.values(m2))if(l.length>1)g.push({why:'Same file size and length',l});
 const sel=new Set();g.forEach(x=>{x.l.sort((a,b)=>b.blob.size-a.blob.size||(a.added||0)-(b.added||0));x.l.slice(1).forEach(s=>sel.add(s.id))});return{groups:g,sel}}
const dupHtml=()=>{const d=S.dup;return `<div class="ov"><div class="hd"><button class="ib" data-a="dupClose" aria-label="Close">${I.back}</button><h2>Find duplicates</h2></div>
 <div class="list">${d.groups.length?d.groups.map(g=>`<h3 class="sh">${g.why}</h3>`+g.l.map((s,i)=>`<label class="row i"><input type="checkbox" data-dup="${s.id}" ${d.sel.has(s.id)?'checked':''}>${art(s)}<div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)} · ${esc(s.album)} · ${(s.blob.size/1048576).toFixed(1)} MB${s.dur?' · '+fmt(s.dur):''}${i==0?' · kept':''}</span></div></label>`).join('')).join(''):`<div class="empty"><div class="eico">${I.check}</div><h2>No duplicates found</h2></div>`}</div>
 ${d.groups.length?`<div class="foot"><div class="btns"><button class="danger" id="dupBtn" data-a="dupDel" ${d.sel.size?'':'disabled'}>${I.trash}Delete ${d.sel.size} selected</button></div></div>`:''}</div>`};
const artists=()=>{const m={};S.songs.forEach(s=>{const a=(s.artist||'').trim();if(a&&a!=NOART)(m[a]??=[]).push(s)});return Object.entries(m).map(([name,songs])=>({name,songs})).sort((a,b)=>a.name.localeCompare(b.name))};
const dmin=sec=>{const m=Math.round(sec/60);return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m<1&&sec>0?'<1':m} min`};
function weekStats(){const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{d,key:d.toLocaleDateString('en-CA'),lbl:d.toLocaleDateString(undefined,{weekday:'short'}),long:d.toLocaleDateString(undefined,{weekday:'long'}),sec:0}});
 const songs={},arts={};let sec=0,plays=0;
 days.forEach(day=>{for(const [id,e] of Object.entries(S.log[day.key]||{})){sec+=e.s;plays+=e.p;day.sec+=e.s;const s=by(id);if(!s)continue;
  const a=songs[id]??={s,sec:0,p:0};a.sec+=e.s;a.p+=e.p;const ar=(s.artist||'').trim();if(ar&&ar!=NOART){const x=arts[ar]??={name:ar,sec:0,p:0};x.sec+=e.s;x.p+=e.p}}});
 const heard=Object.values(songs).filter(x=>x.sec>=10);
 return{days,sec,plays,top:days.reduce((a,b)=>b.sec>a.sec?b:a,days[0]),uniq:heard.length,songs:heard.sort((a,b)=>b.p-a.p||b.sec-a.sec).slice(0,5),artists:Object.values(arts).filter(x=>x.sec>=10).sort((a,b)=>b.sec-a.sec||b.p-a.p).slice(0,5)}}
function statsHtml(){const w=weekStats(),f=d=>d.toLocaleDateString(undefined,{month:'short',day:'numeric'});
 if(w.sec<5)return `<div class="empty"><div class="eico">${I.chart}</div><h2>No listening yet</h2><p>Play some music and your stats for the last 7 days will show up here.</p></div>`;
 const max=Math.max(...w.days.map(d=>d.sec),1),aMax=Math.max(...w.artists.map(a=>a.sec),1),pl=n=>`${n} play${n==1?'':'s'}`,
  cards=[[w.sec<60?'<1':Math.round(w.sec/60),'Minutes listened',''],[w.plays,'Total plays',''],[w.top.sec?w.top.long:'—','Most active day',w.top.sec?dmin(w.top.sec):''],[w.uniq,'Different songs','']];
 return `<p class="note">Last 7 days · ${f(w.days[0].d)} – ${f(w.days[6].d)}</p>
 <div class="cards">${cards.map(([v,l,s])=>`<div class="sc"><b>${v}</b><span>${l}</span>${s?`<small>${s}</small>`:''}</div>`).join('')}</div>
 <div class="sp"><h3>Minutes per day</h3><div class="bars">${w.days.map(d=>`<div class="bc ${d==w.top&&d.sec?'on':''}"><i>${d.sec?Math.max(1,Math.round(d.sec/60)):''}</i><div class="bw"><div class="bb" style="height:${d.sec?Math.max(4,d.sec/max*100):2}%"></div></div><span>${d.lbl}</span></div>`).join('')}</div></div>
 <div class="st2"><div class="sp"><h3>Top artists</h3>${w.artists.length?w.artists.map((a,i)=>`<div class="rr"><span class="rk">${i+1}</span>${artistArt(a.name)}<div class="t"><b>${esc(a.name)}</b><span>${dmin(a.sec)} · ${pl(a.p)}</span><div class="pbar"><i style="width:${a.sec/aMax*100}%"></i></div></div></div>`).join(''):'<p class="note">Songs with an artist name are ranked here.</p>'}</div>
 <div class="sp"><h3>Top songs</h3>${w.songs.map((x,i)=>`<div class="rr"><span class="rk">${i+1}</span>${art(x.s)}<div class="t"><b>${esc(x.s.title)}</b><span>${esc(x.s.artist)} · ${pl(x.p)} · ${dmin(x.sec)}</span></div></div>`).join('')}</div></div>`}
const edbar=(t='Edit mode',sub='',i=I.edit)=>`<div class="edbar">${i}<div><b>${t}</b>${sub?`<span>${sub}</span>`:''}</div></div>`;
function czListHtml(){const q=S.q.toLowerCase(),none='<div class="empty">Nothing matches your search.</div>',mt=s=>!q||(s.title+s.artist+s.album).toLowerCase().includes(q);if(!S.songs.length)return emptyMsg;
 if(S.cz=='pick')return edbar('New album','',I.sel)+(rows([...S.songs].filter(mt).sort((a,b)=>nc(sk(a),sk(b))),0)||none);
 if(S.cz=='albums'){S.alb=realAlbums().filter(a=>S.reorder||!q||(a.name+a.artist).toLowerCase().includes(q));
  if(S.reorder)return edbar('Reorder albums','Drag the handles. This saves as your Custom order.',I.sort)+`<div class="chips"><button class="chip acc" data-a="reorderDone">${I.check}Done</button></div>`+S.alb.map(a=>`<div class="row" data-id="${esc(a.name)}">${aArt(a)}<div class="t"><b>${esc(a.name)}</b><span>${esc(a.artist)} · ${a.songs.length} song${a.songs.length>1?'s':''}</span></div><button class="dh" data-id="${esc(a.name)}" aria-label="Drag to reorder" title="Drag to reorder">${I.grip}</button></div>`).join('');
  const om=S.set.albSort||'new';
  return edbar()+`<div class="chips"><button class="chip acc" data-a="newAlbum">${I.plus}New album</button><button class="chip" data-a="reorder">${I.sort}Reorder</button></div><h3 class="sh first">Order albums by</h3><div class="seg">${[['new','Newest'],['old','Oldest'],['az','A–Z'],['custom','Custom']].map(([k,l])=>`<button class="${om==k?'on':''}" data-a="albSort" data-v="${k}">${l}</button>`).join('')}</div><div style="height:14px"></div>`+(S.alb.length?`<div class="grid">`+S.alb.map((a,i)=>`<button class="card ed" data-a="czAlbum" data-i="${i}">${aArt(a)}<i class="bdg">${I.edit}</i><b>${esc(a.name)}</b><span>${esc(a.artist)} · ${a.songs.length} song${a.songs.length>1?'s':''}</span></button>`).join('')+`</div>`:q?none:'<div class="empty">No albums yet.</div>')}
 if(S.cz=='songs')return edbar()+`<div class="chips"><button class="chip" data-a="selStart">${I.sel}Select</button><button class="chip" data-a="cleanAll">${I.wand}Clean up titles</button><button class="chip" data-a="dups">${I.list}Find duplicates</button></div>`+(rows([...S.songs].filter(mt).sort((a,b)=>nc(sk(a),sk(b))),0,true)||none);
 if(S.cz=='plpick'){const have=new Set(S.plTarget?(S.lists.find(x=>x.id==S.plTarget)||{ids:[]}).ids:[]),all=[...S.songs].filter(x=>!have.has(x.id)&&mt(x)).sort((a,b)=>nc(sk(a),sk(b)));return edbar(S.plTarget?'Add songs':'New playlist','',I.sel)+(rows(all,0)||none)}
 if(S.cz=='playlists')return edbar()+`<div class="chips"><button class="chip acc" data-a="newPlaylist">${I.plus}New playlist</button></div>`+(S.lists.length?[...S.lists].sort((a,b)=>pr(a)-pr(b)).filter(l=>!q||l.name.toLowerCase().includes(q)).map(l=>`<div class="row" data-a="czList" data-id="${l.id}">${art(listSongs(l.id)[0])}<div class="t"><b>${esc(l.name)}</b><span>${l.ids.filter(by).length} song${l.ids.filter(by).length==1?'':'s'}</span></div><span class="du">${S.pins.includes(l.id)?I.pin:''}${I.edit}</span></div>`).join('')||none:'<div class="empty">No playlists yet.</div>')
 S.arts=artists().filter(a=>!q||a.name.toLowerCase().includes(q));
 return edbar()+(S.arts.length?`<div class="agrid">`+S.arts.map((a,i)=>{return `<button class="ac" data-a="czArtist" data-i="${i}">${artistArt(a.name)}<div class="t"><b>${esc(a.name)}</b><span>${a.songs.length} song${a.songs.length>1?'s':''}</span></div></button>`}).join('')+`</div>`:(q?none:'<div class="empty">No artists yet.</div>'))}
function customHtml(){
 if(S.cz=='plist'){const l=S.lists.find(x=>x.id==S.czList),ss=l.ids.map(by).filter(Boolean),focus=S.reorder||S.sel;
  return (focus?'':`<div class="edform" style="margin-bottom:8px"><label for="pn">Playlist name</label><input id="pn" value="${esc(l.name)}"><div class="btns"><button class="pri" data-a="plRename">Save name</button><button class="danger" data-a="delPl">${I.trash}Delete playlist</button></div></div><div class="chips"><button class="chip acc" data-a="plAdd">${I.plus}Add songs</button><button class="chip" data-a="plAddAlbum">${I.alb}Add album</button><button class="chip ${S.pins.includes(l.id)?'acc':''}" data-a="pinList">${I.pin}${S.pins.includes(l.id)?'Pinned':'Pin to top'}</button></div>`)+`<h3 class="sh">Songs</h3>`+tools('',true)+(rows(ss,1)||'<div class="empty">No songs yet.</div>')}
 if(S.cz=='album'){const a=albums().find(x=>x.name==S.czAlbum),focus=S.reorder||S.sel;return (focus?'':`<div class="edit"><div class="edcover">${aArt(a)}<div class="btns" style="justify-content:center"><button class="sec" data-a="czPick">${I.img}Change cover</button>${S.covers[a.name]?`<button class="sec" data-a="czReset">Reset</button>`:''}<button class="sec" data-a="albumPl">${I.plusList}Add to playlist</button></div></div>
  <div class="edform"><label for="a1">Album name</label><input id="a1" value="${esc(a.name)}"><label for="a2">Artist</label><input id="a2" value="${esc(a.artist=='Various artists'?'':a.artist)}" placeholder="Keep each song's artist"><button class="pri block" data-a="czSave">Save changes</button><button class="danger block" data-a="albUngroup">${I.trash}Remove album</button></div></div>`)+`<h3 class="sh">Songs</h3>`+tools('',true,true)+rows(a.songs,1,true)}
 const nA=realAlbums().length,nR=artists().length,c=(n,w)=>`${n} ${w}${n==1?'':'s'}`;
 return `<div class="czg">${[['albums',I.alb,'Albums',c(nA,'album')],['playlists',I.list,'Playlists',c(S.lists.length,'playlist')],['artists',I.person,'Artists',c(nR,'artist')],['songs',I.song,'Songs',c(S.songs.length,'song')]].map(([k,i,t,n])=>`<button class="czc" data-a="cz" data-v="${k}"><span class="czi">${i}</span><div class="t"><b>${t}</b><span class="cnt">${n}</span></div><span class="chev">${I.chev}</span></button>`).join('')}</div>`}
async function renameArtist(o,n){for(const x of S.songs)if(x.artist==o){x.artist=n;await dbPut(x)}
 if(n!=o&&S.artImgs[o]){if(!S.artImgs[n])S.artImgs[n]=S.artImgs[o];delete S.artImgs[o]}if(S.artist==o)S.artist=n;await persist();media()}
async function albumApply(o,n,ar){for(const s of S.songs)if(s.album==o){s.album=n;if(ar)s.artist=ar;await dbPut(s)}
 if(n!=o&&S.covers[o]){S.covers[n]=S.covers[o];delete S.covers[o]}if(n!=o&&S.set.albOrder){const i=S.set.albOrder.indexOf(o);if(i>=0)S.set.albOrder[i]=n}if(S.album==o)S.album=n;await persist();media()}
function refreshCover(){const v={};['a1','a2','e1','e2','e3'].forEach(i=>{const e=$('#'+i);if(e)v[i]=e.value});render();for(const i in v){const e=$('#'+i);if(e)e.value=v[i]}}
/* ---------- actions ---------- */
async function saveSong(){const s=by(S.sheet.id);{const nt=$('#e1').value.trim()||s.title;if(nt!=s.title&&s.sk==null)s.sk=s.title;s.title=nt}s.artist=$('#e2').value.trim()||NOART;s.album=$('#e3').value.trim()||'Unknown Album';await dbPut(s);S.sheet=null;media();render()}
async function groupAs(ids,name,artist){const tgt=albums().find(a=>a.name==name),set=new Set(ids);let n=0;
 if(tgt)for(const s of tgt.songs)if(!set.has(s.id)){s.pos=n++;await dbPut(s)}
 for(const id of ids){const s=by(id);if(!s)continue;s.album=name;s.pos=n++;if(artist)s.artist=artist;await dbPut(s)}}
async function ungroup(ids){for(const id of ids){const s=by(id);if(!s)continue;s.album=NOALB;delete s.pos;await dbPut(s)}}
/* sleep-timer dial */
const SLP={min:5,max:120},DC=2*Math.PI*86;
const dialEnd=m=>'Until '+new Date(Date.now()+m*6e4).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const dialSvg=m=>{const a=m/SLP.max*2*Math.PI;let t='';for(let i=0;i<12;i++){const r=i*Math.PI/6,b=i%3==0,r1=b?64:69;t+=`<line class="tk ${b?'b':''}" x1="${(110+r1*Math.sin(r)).toFixed(1)}" y1="${(110-r1*Math.cos(r)).toFixed(1)}" x2="${(110+75*Math.sin(r)).toFixed(1)}" y2="${(110-75*Math.cos(r)).toFixed(1)}"/>`}
 return `<svg viewBox="0 0 220 220" class="dsvg" aria-hidden="true"><circle class="dtr" cx="110" cy="110" r="86"/><circle id="dArc" class="dar" cx="110" cy="110" r="86" transform="rotate(-90 110 110)" stroke-dasharray="${m/SLP.max*DC} ${DC}"/>${t}<circle id="dKn" class="dkn" cx="${110+86*Math.sin(a)}" cy="${110-86*Math.cos(a)}" r="13"/></svg>`};
function dialSet(m){if(!S.sheet||S.sheet.t!='sleep'||!$('#dArc'))return;m=Math.min(SLP.max,Math.max(SLP.min,Math.round(m)));S.sheet.m=m;const a=m/SLP.max*2*Math.PI;
 $('#dArc').setAttribute('stroke-dasharray',`${m/SLP.max*DC} ${DC}`);const k=$('#dKn');k.setAttribute('cx',110+86*Math.sin(a));k.setAttribute('cy',110-86*Math.cos(a));
 $('#dm').textContent=m;$('#de').textContent=dialEnd(m);$('.dial').setAttribute('aria-valuenow',m)}
let dd=null,dialUpAt=0;
const dialAt=(e,first)=>{const r=dd.getBoundingClientRect(),a=(Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2))*180/Math.PI+360)%360,raw=a/3,p=S.sheet.m;let m=Math.round(raw/5)*5;
 if(!first){if(p>90&&raw<30)m=SLP.max;else if(p<30&&raw>90)m=SLP.min}dialSet(m)};
document.addEventListener('pointerdown',e=>{const d=e.target.closest&&e.target.closest('.dial');if(!d||!S.sheet||S.sheet.t!='sleep')return;dd=d;try{d.setPointerCapture(e.pointerId)}catch{}d.focus({preventScroll:true});dialAt(e,true);e.preventDefault()});
document.addEventListener('pointermove',e=>{if(dd)dialAt(e)});
const dialUp=()=>{if(dd){dd=null;dialUpAt=Date.now()}};document.addEventListener('pointerup',dialUp);document.addEventListener('pointercancel',dialUp);
async function delSongs(ids){const n=ids.length;if(!n||!confirm(n==1?'Delete this song from your library?':`Delete ${n} songs from your library?`))return;
 for(const id of ids){await dbDel(id);if(S.cur==id){au.pause();au.removeAttribute('src');S.cur=null;S.full=false}}
 const z=new Set(ids);S.songs=S.songs.filter(s=>!z.has(s.id));S.liked=S.liked.filter(x=>!z.has(x));S.lists.forEach(l=>l.ids=l.ids.filter(x=>!z.has(x)));await persist();S.sheet=null;S.sel=null;render()}
async function saveMulti(){const ar=$('#e2').value.trim(),al=$('#e3').value.trim();for(const id of S.sel){const s=by(id);if(ar)s.artist=ar;if(al)s.album=al;await dbPut(s)}S.sheet=null;S.sel=null;media();render();toast('Songs updated')}
/* drag-handle reordering */
const rowsOf=l=>[...l.children].filter(c=>c.classList.contains('row'));
const plId=()=>S.tab=='custom'&&S.cz=='plist'?S.czList:S.list;
const curOrder=()=>S.tab=='custom'&&S.cz=='albums'?S.alb.map(a=>a.name):S.tab=='custom'&&S.cz=='album'?albums().find(x=>x.name==S.czAlbum).songs.map(s=>s.id):(plId()=='liked'?S.liked:S.lists.find(x=>x.id==plId()).ids).filter(by);
async function applyOrder(ids){
 if(S.tab=='custom'&&S.cz=='albums'){S.set.albOrder=ids;S.set.albSort='custom';await persist();render();return}
 if(S.tab=='custom'&&S.cz=='album'){for(const [i,id] of ids.entries()){const s=by(id);if(s&&s.pos!==i){s.pos=i;await dbPut(s)}}}
 else{const arr=plId()=='liked'?S.liked:S.lists.find(x=>x.id==plId()).ids,rest=arr.filter(x=>!ids.includes(x));arr.splice(0,arr.length,...ids,...rest);await persist()}
 render()}
async function kbMove(id,d){const ids=curOrder(),i=ids.indexOf(id),j=i+d;if(i<0||j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];await applyOrder(ids);const h=document.querySelector(`.dh[data-id="${id}"]`);if(h)h.focus()}
let rd=null;
function rdPlace(){const r=rd.row,l=r.parentNode;r.style.transform='';const sib=rowsOf(l).filter(x=>x!==r),vis=rd.top0+(rd.y-rd.y0),c=vis+r.offsetHeight/2;
 let ref=null;for(const x of sib){const b=x.getBoundingClientRect();if(b.top+b.height/2>c){ref=x;break}}
 if(!ref&&sib.length)ref=sib[sib.length-1].nextSibling;
 if(ref!==r&&ref!==r.nextSibling)l.insertBefore(r,ref);
 r.style.transform=`translateY(${vis-r.getBoundingClientRect().top}px)`}
function rdLoop(){if(!rd)return;const m=$('#main'),b=m.getBoundingClientRect();let v=0;
 if(rd.y<b.top+70)v=-Math.min(20,(b.top+70-rd.y)/4+2);else if(rd.y>b.bottom-150)v=Math.min(20,(rd.y-(b.bottom-150))/4+2);
 if(v){m.scrollTop+=v;rdPlace()}rd.raf=requestAnimationFrame(rdLoop)}
document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('.dh');if(!h||rd)return;if(e.pointerType=='mouse'&&e.button!==0)return;const row=h.closest('.row');if(!row)return;e.preventDefault();
 rd={row,pid:e.pointerId,y:e.clientY,y0:e.clientY,top0:row.getBoundingClientRect().top};try{h.setPointerCapture(e.pointerId)}catch{}
 row.classList.add('drag');document.body.classList.add('rdrag');rd.raf=requestAnimationFrame(rdLoop)});
document.addEventListener('pointermove',e=>{if(rd&&e.pointerId==rd.pid){rd.y=e.clientY;rdPlace()}});
const rdEnd=ok=>{if(!rd)return;const d=rd;rd=null;cancelAnimationFrame(d.raf);document.body.classList.remove('rdrag');d.row.classList.remove('drag');d.row.style.transform='';
 if(!ok||!d.row.isConnected){render();return}applyOrder(rowsOf(d.row.parentNode).map(x=>x.dataset.id))};
document.addEventListener('pointerup',e=>{if(rd&&e.pointerId==rd.pid)rdEnd(true)});document.addEventListener('pointercancel',e=>{if(rd&&e.pointerId==rd.pid)rdEnd(false)});
function newList(then){const n=prompt('Playlist name');if(!n||!n.trim())return null;const l={id:uid(),name:n.trim(),ids:[]};S.lists.push(l);persist();return l}
async function shrink(f){try{const b=await createImageBitmap(f),k=Math.min(1,800/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.88))||f}catch{return f}}
/* export / import */
async function exportBox(ids,o){const parts=[],H={v:2,songs:[],covers:{},artImgs:{},lists:[],liked:[],set:null,hist:null};let off=0;
 const put=b=>{const r=[off,b.size,b.type];parts.push(b);off+=b.size;return r};
 const sel=S.songs.filter(s=>ids.has(s.id));
 for(const s of sel)H.songs.push({id:s.id,key:s.key,title:s.title,artist:s.artist,album:s.album,dur:s.dur,added:s.added,audio:put(s.blob),cover:s.cover?put(s.cover):null,pos:s.pos,sk:s.sk,cv:s.cv?put(s.cv):null});
 new Set(sel.map(s=>s.album)).forEach(a=>{if(S.covers[a])H.covers[a]=put(S.covers[a])});
 new Set(sel.map(s=>s.artist)).forEach(a=>{if(S.artImgs[a])H.artImgs[a]=put(S.artImgs[a])});
 H.lists=S.lists.map(l=>({name:l.name,ids:l.ids.filter(i=>ids.has(i)),was:l.ids.length})).filter(l=>l.ids.length||!l.was).map(l=>({name:l.name,ids:l.ids}));
 H.liked=S.liked.filter(i=>ids.has(i));H.pins=S.pins.map(p=>{if(p=='liked'||p.startsWith('smart:'))return p;const l=S.lists.find(x=>x.id==p);return l&&H.lists.some(y=>y.name==l.name)?'n:'+l.name:null}).filter(Boolean);if(o.set)H.set=S.set;
 if(o.hist){const log={},counts={};for(const [day,es] of Object.entries(S.log)){const e={};for(const [id,v] of Object.entries(es))if(ids.has(id))e[id]=v;if(Object.keys(e).length)log[day]=e}
  for(const [id,c] of Object.entries(S.counts))if(ids.has(id))counts[id]=c;H.hist={log,counts}}
 const h=new TextEncoder().encode(JSON.stringify(H)),pre=new Uint8Array(12);pre.set([...'TUNEBOX1'].map(c=>c.charCodeAt(0)));new DataView(pre.buffer).setUint32(8,h.length);
 dl(new Blob([pre,h,...parts],{type:'application/octet-stream'}),`mp3s-${new Date().toISOString().slice(0,10)}.mp3s`)}
async function exportMp3(ids){const sel=S.songs.filter(s=>ids.has(s.id));let i=0;for(const s of sel){toast(`Downloading ${++i} of ${sel.length}…`);dl(s.blob,`${s.artist} - ${s.title}.mp3`.replace(/[\\/:*?"<>|]/g,'_'));await new Promise(r=>setTimeout(r,600))}}
async function importBox(f){try{
 if(new TextDecoder().decode(await f.slice(0,8).arrayBuffer())!='TUNEBOX1'){if(/\.(mp3|m4a|wav|ogg|flac)$/i.test(f.name)||f.type.startsWith('audio/'))return addFiles([f]);return toast('That is not an mp3s backup')}
 const hl=new DataView(await f.slice(8,12).arrayBuffer()).getUint32(0),H=JSON.parse(await f.slice(12,12+hl).text()),base=12+hl,bl=r=>r&&f.slice(base+r[0],base+r[0]+r[1],r[2]);
 const map={};let n=0;
 for(const m of H.songs){toast(`Importing ${++n} of ${H.songs.length}…`);const ex=S.songs.find(s=>s.key==m.key);if(ex){map[m.id]=ex.id;continue}
  const s={id:uid(),key:m.key,title:m.title,artist:m.artist,album:m.album,dur:m.dur,added:m.added,blob:bl(m.audio),cover:bl(m.cover),pos:m.pos,sk:m.sk,cv:bl(m.cv)};map[m.id]=s.id;await dbPut(s);S.songs.push(s)}
 for(const [a,r] of Object.entries(H.covers||{}))if(!S.covers[a])S.covers[a]=bl(r);
 for(const [a,r] of Object.entries(H.artImgs||{}))if(!S.artImgs[a])S.artImgs[a]=bl(r);
 if(H.hist){for(const [day,es] of Object.entries(H.hist.log||{}))for(const [oid,e] of Object.entries(es)){const id=map[oid];if(!id)continue;const t=(S.log[day]??={})[id]??={s:0,p:0};t.s=Math.max(t.s,e.s||0);t.p=Math.max(t.p,e.p||0)}
  for(const [oid,c] of Object.entries(H.hist.counts||{})){const id=map[oid];if(!id)continue;const t=S.counts[id]??={n:0,t:0};t.n=Math.max(t.n,c.n||0);t.t=Math.max(t.t,c.t||0)}logDirty=true;saveLog()}
 (H.lists||[]).forEach(l=>{let x=S.lists.find(y=>y.name==l.name);if(!x)S.lists.push(x={id:uid(),name:l.name,ids:[]});l.ids.map(i=>map[i]).filter(i=>i&&!x.ids.includes(i)).forEach(i=>x.ids.push(i))});
 (H.liked||[]).map(i=>map[i]).forEach(i=>i&&!S.liked.includes(i)&&S.liked.push(i));
 (H.pins||[]).forEach(p=>{let id=p;if(p.startsWith('n:')){const l=S.lists.find(x=>x.name==p.slice(2));id=l&&l.id}if(id&&!S.pins.includes(id))S.pins.push(id)});
 if(H.set)Object.assign(S.set,H.set);await persist();theme();toast('Backup imported');render()}catch(e){toast('Could not read that file')}}
/* ---------- events ---------- */
async function entryFiles(en){if(en.isFile)return new Promise(r=>en.file(f=>r([f]),()=>r([])));if(!en.isDirectory)return[];const rd=en.createReader(),all=[];for(;;){const b=await new Promise(r=>rd.readEntries(r,()=>r([])));if(!b.length)break;all.push(...b)}return(await Promise.all(all.map(entryFiles))).flat()}
document.addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types||[]].includes('Files')){e.preventDefault();document.body.classList.add('dragging')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')});
document.addEventListener('drop',async e=>{if(!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();document.body.classList.remove('dragging');
 const items=[...(e.dataTransfer.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean),
  files=items.length?(await Promise.all(items.map(entryFiles))).flat():[...e.dataTransfer.files];
 files.filter(f=>/\.(mp3s|tunebox)$/i.test(f.name)).forEach(importBox);addFiles(files)});
document.addEventListener('keydown',e=>{const t=e.target;
 if(e.key=='Enter'&&t.tagName=='INPUT'&&!/^(checkbox|range|number|search|file)$/.test(t.type)){const c=t.closest('.sheet,.edform'),b=c&&c.querySelector('button.pri');if(b&&!b.disabled){e.preventDefault();b.click();return}}
 if(t.classList&&t.classList.contains('dial')){const k=e.key,v=k=='ArrowRight'||k=='ArrowUp'?1:k=='ArrowLeft'||k=='ArrowDown'?-1:0;if(v){e.preventDefault();dialSet(S.sheet.m+(e.shiftKey?5:1)*v)}return}
 if(t.classList&&t.classList.contains('dh')&&(e.key=='ArrowUp'||e.key=='ArrowDown')){e.preventDefault();kbMove(t.dataset.id,e.key=='ArrowUp'?-1:1);return}if(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==' '&&t.tagName!='BUTTON'){e.preventDefault();toggle()}else if(e.key=='ArrowRight')next(false);else if(e.key=='ArrowLeft')prev();
 else if(e.key=='Escape'){if(S.sheet)S.sheet=null;else if(S.full)S.full=false;else if(S.exp)S.exp=null;else return;render()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else{S.playing=!au.paused;try{render()}catch(e){}}});
addEventListener('pagehide',flush);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,d=el.dataset;if(a=='close'&&(e.target!==el||Date.now()-dialUpAt<400))return;
 const set=()=>{persist();theme()};
 switch(a){
 case'tab':S.tab=d.v;S.plHome=false;S.album=S.list=S.artist=null;S.cz=null;S.q='';S.sel=null;S.reorder=false;render();break;
 case'back':if(S.tab=='custom'&&S.cz){if(S.cz=='plpick'&&S.plHome&&!S.plTarget){S.plHome=false;S.tab='lists';S.cz=null}else S.cz=({album:'albums',artist:'artists',pick:'albums',plist:'playlists',plpick:S.plTarget?'plist':'playlists'})[S.cz]||null;S.q=''}else if(S.album!=null)S.album=null;else if(S.list!=null)S.list=null;else S.artist=null;S.sel=null;S.reorder=false;render();break;
 case'add':if(matchMedia('(pointer:fine)').matches){S.sheet={t:'add'};render()}else $('#fAudio').click();break;
 case'album':S.album=S.alb[d.i].name;render();break;
 case'openList':S.list=d.id;render();break;
 case'play':play(S.ctx,+d.i);break;
 case'playall':if(S.ctx.length)play(S.ctx,0);break;
 case'shufplay':if(S.ctx.length){S.shuf=true;play(S.ctx,Math.floor(Math.random()*S.ctx.length))}break;
 case'pp':toggle();break;case'next':next(false);break;case'prev':prev();break;
 case'full':S.full=!S.full;render();break;
 case'shuf':S.shuf=!S.shuf;render();break;case'rep':S.rep=(S.rep+1)%3;render();break;
 case'like':case'likeSheet':{const s=cur()&&a=='like'?cur():by(S.sheet.id),i=S.liked.indexOf(s.id);i<0?S.liked.push(s.id):S.liked.splice(i,1);persist();render();break}
 case'menu':S.sheet={t:'song',id:d.id};render();break;
 case'songedit':S.sheet={t:'songedit',id:d.id};render();break;
 case'close':S.sheet=null;render();break;
 case'addFiles':$('#fAudio').click();S.sheet=null;render();break;
 case'addFolder':$('#fFolder').click();S.sheet=null;render();break;
 case'clearLog':if(confirm('Clear your listening history? Stats and most-played lists will start over.')){S.log={};S.counts={};await kvSet('log',{});await kvSet('counts',{});toast('History cleared')}break;
 case'cz':S.tab='custom';S.cz=d.v;S.album=S.list=S.artist=null;S.q='';S.sel=null;S.reorder=false;render();break;
 case'czAlbum':S.czAlbum=S.alb[d.i].name;S.cz='album';S.q='';S.sel=null;S.reorder=false;render();break;
 case'av':S.av=d.v;S.q='';render();break;
 case'artist':S.artist=S.arts[d.i].name;render();break;
 case'editArtist':S.sheet={t:'artist',n:S.artist};render();break;
 case'editAlbum':S.tab='custom';S.cz='album';S.czAlbum=S.album;S.album=S.list=S.artist=null;S.q='';S.sel=null;S.reorder=false;render();break;
 case'editList':S.tab='custom';S.cz='plist';S.czList=S.list;S.album=S.list=S.artist=null;S.q='';S.sel=null;S.reorder=false;render();break;
 case'albumPl':{const n=S.album!=null?S.album:S.czAlbum,al=albums().find(x=>x.name==n);if(al){S.sheet={t:'pl',ids:al.songs.map(x=>x.id),lbl:`Add "${n}" to playlist`};render()}break}
 case'artistPl':{const ar=artists().find(x=>x.name==S.artist);if(ar){S.sheet={t:'pl',ids:ar.songs.map(x=>x.id),lbl:`Add all by ${ar.name} to playlist`};render()}break}
 case'plAddAlbum':S.sheet={t:'plalbum',lid:S.czList};render();break;
 case'plalbumGo':{const l=S.lists.find(x=>x.id==S.sheet.lid),al=albums().find(x=>x.name==d.n);if(l&&al){const n0=l.ids.length;al.songs.forEach(x=>{if(!l.ids.includes(x.id))l.ids.push(x.id)});await persist();S.sheet=null;render();const n=l.ids.length-n0;toast(n?`Added ${n} song${n==1?'':'s'} from "${al.name}"`:`Already in ${l.name}`)}break}
 case'goArtist':{const x=by(S.sheet.id);S.sheet=null;S.full=false;S.tab='albums';S.av='artists';S.album=S.list=null;S.artist=x.artist;S.cz=null;S.q='';S.sel=null;S.reorder=false;render();break}
 case'goAlbum':{const x=by(S.sheet.id);S.sheet=null;S.full=false;S.tab='albums';S.av='albums';S.artist=S.list=null;S.album=x.album;S.cz=null;S.q='';S.sel=null;S.reorder=false;render();break}
 case'artPick':S.imgFor={k:'artist',n:S.sheet.n};$('#fImg').click();break;
 case'artReset':delete S.artImgs[S.sheet.n];await persist();refreshCover();break;
 case'newPlaylistHere':S.tab='custom';S.cz='plpick';S.plTarget=null;S.plHome=true;S.album=S.list=S.artist=null;S.sel=new Set();S.reorder=false;S.q='';render();break;
 case'czArtist':S.sheet={t:'artist',n:S.arts[d.i].name};render();break;
 case'albSort':{const cu=realAlbums().map(a=>a.name);S.set.albSort=d.v;if(d.v=='custom'&&!(S.set.albOrder||[]).length)S.set.albOrder=cu;await persist();render();break}
 case'albUngroup':{const al=albums().find(x=>x.name==S.czAlbum);if(!al)break;if(!confirm(`Remove the album "${al.name}"? Its ${al.songs.length} song${al.songs.length==1?'':'s'} will stay in your library.`))break;await ungroup(al.songs.map(x=>x.id));S.set.albOrder=(S.set.albOrder||[]).filter(x=>x!=al.name);await persist();S.cz='albums';S.sel=null;S.reorder=false;media();render();toast('Album removed');break}
 case'pinList':{const id=plId();if(!id)break;const i=S.pins.indexOf(id);i<0?S.pins.push(id):S.pins.splice(i,1);await persist();render();toast(i<0?'Pinned to the top of Playlists':'Unpinned');break}
 case'czPick':S.imgFor={k:'album',n:S.czAlbum};$('#fImg').click();break;
 case'czReset':delete S.covers[S.czAlbum];await persist();media();refreshCover();break;
 case'czSave':{const o=S.czAlbum,n=$('#a1').value.trim()||o;await albumApply(o,n,$('#a2').value.trim());S.czAlbum=n;render();toast('Album saved');break}
 
 
 
 case'speed':{const L=[1,1.25,1.5,2,.75],i=L.indexOf(S.set.speed||1);S.set.speed=L[(i+1)%L.length];au.defaultPlaybackRate=au.playbackRate=S.set.speed;persist();render();break}
 case'sleep':{const l=S.sleep&&S.sleep.at?Math.round((S.sleep.at-Date.now())/3e5)*5:45;S.sheet={t:'sleep',m:Math.min(SLP.max,Math.max(SLP.min,l))};render();break}
 case'sleepGo':{const m=S.sheet.m;S.sleep={at:Date.now()+m*60000};S.sheet=null;render();toast(`Sleep timer: ${m} min`);break}
 case'dstep':dialSet(S.sheet.m+(+d.v));break;
 case'sleepSet':S.sleep={at:Date.now()+(+d.v)*60000};S.sheet=null;render();toast(`Sleep timer: ${d.v} min`);break;
 case'sleepEos':S.sleep={eos:true};S.sheet=null;render();toast('Will pause after this song');break;
 case'sleepOff':S.sleep=null;S.sheet=null;render();break;
 case'queue':S.sheet={t:'queue'};render();break;
 case'qjumpu':{const id=S.up.splice(+d.i,1)[0];S.sheet=null;load(id);break}
 case'qjump':S.qi=+d.i;S.sheet=null;load();break;
 case'qrmu':S.up.splice(+d.i,1);render();break;
 case'qrm':S.queue.splice(+d.i,1);render();break;
 case'qclear':S.up=[];S.queue.length=S.qi+1;render();break;
 case'playnext':case'addq':{const id=S.sheet.id;S.sheet=null;if(!S.cur){play([by(id)],0);break}a=='playnext'?S.up.unshift(id):S.up.push(id);render();toast(a=='playnext'?'Playing next':'Added to queue');break}
 case'selClean':S.sheet={t:'clean',ids:[...S.sel],o:CLOPT()};render();break;
 case'cleanAll':S.sheet={t:'clean',ids:S.songs.map(s=>s.id),o:CLOPT()};render();break;
 case'cleanApply':{const ch=cleanPlan(S.sheet.ids,S.sheet.o);for(const x of ch){if(x.title!=x.s.title&&x.s.sk==null)x.s.sk=x.s.title;x.s.title=x.title;x.s.artist=x.artist;await dbPut(x.s)}S.sheet=null;S.sel=null;media();render();toast(`Cleaned ${ch.length} title${ch.length==1?'':'s'}`);break}
 case'saveArtist':{const o=S.sheet.n,n=$('#e1').value.trim();if(!n){toast('Enter a name');break}await renameArtist(o,n);S.sheet=null;render();toast('Artist saved');break}
 case'dups':S.dup=findDups();render();break;
 case'dupClose':S.dup=null;render();break;
 case'dupDel':{const ids=[...S.dup.sel];S.dup.groups.forEach(g=>{if(g.l.every(s=>S.dup.sel.has(s.id))){const k=g.l[0].id;const i=ids.indexOf(k);if(i>=0)ids.splice(i,1)}});if(!ids.length)break;await delSongs(ids);if(!by(ids[0])){S.dup=findDups();render()}break}
 case'selStart':S.sel=new Set();S.reorder=false;render();break;
 case'selCancel':if(S.tab=='custom'&&S.cz=='pick')S.cz='albums';else if(S.tab=='custom'&&S.cz=='plpick'){if(S.plHome&&!S.plTarget){S.plHome=false;S.tab='lists';S.cz=null}else S.cz=S.plTarget?'plist':'playlists'}S.sel=null;render();break;
 case'selAll':{const all=S.ctx.map(s=>s.id);S.sel=all.length&&all.every(i=>S.sel.has(i))?new Set():new Set(all);render();break}
 case'tog':S.sel.has(d.id)?S.sel.delete(d.id):S.sel.add(d.id);render();break;
 case'selEdit':S.sheet={t:'multi'};render();break;
 case'selList':S.sheet={t:'pl',ids:[...S.sel]};render();break;
 case'selDel':delSongs([...S.sel]);break;
 case'saveMulti':saveMulti();break;
 case'reorder':S.reorder=true;S.sel=null;render();break;
 case'reorderDone':S.reorder=false;render();break;
 case'sortaz':{const l=albums().find(x=>x.name==S.czAlbum).songs;[...l].sort((x,y)=>nc(x.title,y.title)).forEach((s,n)=>s.pos=n);for(const s of l)await dbPut(s);render();break}
 case'newPlaylist':S.tab='custom';S.cz='plpick';S.plTarget=null;S.plHome=false;S.sel=new Set();S.reorder=false;S.q='';render();break;
 case'plAdd':S.cz='plpick';S.plTarget=S.czList;S.plHome=false;S.sel=new Set();S.reorder=false;S.q='';render();break;
 case'czList':S.czList=d.id;S.cz='plist';S.q='';S.sel=null;S.reorder=false;render();break;
 case'plpickGo':{const ids=[...S.sel];if(!ids.length)break;let l=S.plTarget&&S.lists.find(x=>x.id==S.plTarget);
  if(!l){const n=prompt('Playlist name');if(!n||!n.trim())break;l={id:uid(),name:n.trim(),ids:[]};S.lists.push(l)}
  ids.forEach(i=>{if(!l.ids.includes(i))l.ids.push(i)});await persist();if(S.plHome&&!S.plTarget){S.plHome=false;S.tab='lists';S.cz=null;S.list=l.id}else{S.czList=l.id;S.cz='plist'}S.sel=null;S.q='';render();toast(`${ids.length} song${ids.length==1?'':'s'} added`);break}
 case'plRm':{const l=S.lists.find(x=>x.id==S.czList),z=new Set(S.sel);l.ids=l.ids.filter(x=>!z.has(x));S.sel=null;await persist();render();toast('Removed from playlist');break}
 case'plRename':{const l=S.lists.find(x=>x.id==S.czList),n=$('#pn').value.trim();if(n){l.name=n;await persist();render();toast('Playlist saved')}break}
 case'delPl':{const l=S.lists.find(x=>x.id==S.czList);if(l&&confirm(`Delete "${l.name}"? Its songs will stay in your library.`)){S.lists=S.lists.filter(x=>x!=l);S.pins=S.pins.filter(x=>x!=l.id);S.cz='playlists';await persist();render();toast('Playlist deleted')}break}
 case'newAlbum':S.tab='custom';S.cz='pick';S.album=S.list=S.artist=null;S.sel=new Set();S.reorder=false;S.q='';render();break;
 case'grpOpen':if(S.sel&&S.sel.size){S.sheet={t:'group',ids:[...S.sel]};render()}break;
 case'grpSave':{const name=$('#g1').value.trim();if(!name){toast('Enter an album name');break}
  const ids=S.sheet.ids,pick=S.cz=='pick',rm=name.toLowerCase()==NOALB.toLowerCase();
  if(rm)await ungroup(ids);else await groupAs(ids,name,$('#g2').value.trim());
  S.sheet=null;S.sel=null;if(pick){if(rm)S.cz='albums';else{S.czAlbum=name;S.cz='album'}}S.q='';media();render();toast(rm?'Removed from album':`${ids.length} song${ids.length==1?'':'s'} in "${name}"`);break}
 case'grpRemove':{const ids=S.sheet.ids;await ungroup(ids);S.sheet=null;S.sel=null;media();render();toast('Removed from album');break}
 case'songCover':S.imgFor={k:'songs',ids:[S.sheet.id]};$('#fImg').click();break;
 case'multiCover':S.imgFor={k:'songs',ids:[...S.sel]};$('#fImg').click();break;
 case'songCoverReset':case'multiCoverReset':{const ids=a=='songCoverReset'?[S.sheet.id]:[...S.sel];for(const id of ids){const s=by(id);s.cv=null;await dbPut(s)}if(a=='multiCoverReset')S.sheet=null;media();refreshCover();break}
 case'saveSong':saveSong();break;
 case'delSong':delSongs([S.sheet.id]);break;
    case'addpl':S.sheet={t:'pl',ids:[S.sheet.id]};render();break;
 case'pladd':{const l=S.lists.find(x=>x.id==d.id);const n0=l.ids.length;S.sheet.ids.forEach(i=>{if(!l.ids.includes(i))l.ids.push(i)});persist();const n=l.ids.length-n0;S.sheet=null;S.sel=null;render();toast(n?`Added ${n} song${n==1?'':'s'} to ${l.name}`:`Already in ${l.name}`);break}
 case'plnew':{const l=newList();if(l){S.sheet.ids.forEach(i=>l.ids.push(i));persist();toast('Added to '+l.name)}S.sheet=null;S.sel=null;render();break}
 case'rmpl':{const l=S.lists.find(x=>x.id==S.list);l.ids=l.ids.filter(x=>x!=S.sheet.id);persist();S.sheet=null;render();break}
 case'newList':newList();render();break;
 case'renList':{const l=S.lists.find(x=>x.id==S.list),n=prompt('Rename playlist',l.name);if(n&&n.trim()){l.name=n.trim();persist();render()}break}
 case'delList':{const l=S.lists.find(x=>x.id==S.list),k=l?l.ids.filter(by).length:0;if(l&&confirm(`Delete "${l.name}"? Its ${k} song${k==1?'':'s'} will stay in your library.`)){S.pins=S.pins.filter(x=>x!=S.list);S.lists=S.lists.filter(x=>x.id!=S.list);S.list=null;persist();render();toast('Playlist deleted')}break}
 case'theme':S.set.theme=d.v;S.set.bg='';set();render();break;
 case'bgm':S.set.bgm=d.v;if(d.v=='gradient'&&!S.set.bg2)S.set.bg2=S.set.bg;set();render();break;
 
 case'cols':S.set.cols=+d.v;set();render();break;
 case'importBox':$('#fBackup').click();break;
 case'export':S.exp=new Set(S.songs.map(s=>s.id));render();break;
 case'closeExp':S.exp=null;render();break;
 case'expAll':S.exp=S.exp.size==S.songs.length?new Set():new Set(S.songs.map(s=>s.id));render();break;
 case'expBox':if(!S.exp.size)return toast('Pick at least one song');exportBox(S.exp,{set:$('#exs').checked,hist:$('#exh').checked});break;
 case'expMp3':if(!S.exp.size)return toast('Pick at least one song');exportMp3(S.exp);break;
 case'wipe':if(confirm('Delete every song, cover and playlist on this device?')&&confirm('This cannot be undone. Export first if unsure. Delete everything?')){au.pause();au.removeAttribute('src');await dbClear();S.songs=[];S.covers={};S.artImgs={};S.pins=[];S.log={};S.counts={};S.pos={};await kvSet('log',{});await kvSet('counts',{});await kvSet('pos',{});await kvSet('resume',null);S.lists=[];S.liked=[];S.cur=null;S.full=false;await persist();render();toast('Library cleared')}break}});
document.addEventListener('input',e=>{const t=e.target,set=()=>{persist();theme()};
 if(t.id=='q'){S.q=t.value;$('#list').innerHTML=listHtml()}
 else if(t.id=='seek'){seeking=true;if(au.duration)au.currentTime=t.value/1000*au.duration}
 else if(t.id=='sn'){S.set.name=t.value||'mp3s';$('#pvn').textContent=S.set.name;set()}
 else if(t.classList.contains('hue')){const k=t.dataset.k,c=S.hsv[k];cpSet(k,[+t.value,c[1],c[2]])}
 else if(t.classList.contains('ri')){const k=t.dataset.k,v=[...document.querySelectorAll(`.ri[data-k="${k}"]`)].map(i=>Math.min(255,Math.max(0,+i.value||0))),hex=r2h(...v),c=hex2hsv(hex);if(!c[1]||!c[2])c[0]=S.hsv[k][0];cpSet(k,c,hex)}
 else if(t.id=='bo'){S.set.bo=+t.value;$('#bov').textContent=t.value+' px';set()}
 else if(t.id=='rd'){S.set.round=+t.value;$('#rdv').textContent=t.value;set()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id=='seek')seeking=false;
 else if(t.id=='bgon'){S.set.bg=t.checked?themeBg():'';S.set.bgm=S.set.bgm||'solid';persist();theme();render()}
 else if(t.dataset.cl){S.sheet.o[t.dataset.cl]=t.checked;render()}
 else if(t.dataset.dup){const d=S.dup;t.checked?d.sel.add(t.dataset.dup):d.sel.delete(t.dataset.dup);const b=$('#dupBtn');if(b){b.lastChild.textContent=`Delete ${d.sel.size} selected`;b.disabled=!d.sel.size}}
 else if(t.id=='bl'){S.set.blur=t.checked;persist()}
 else if(S.exp&&t.dataset.id){t.checked?S.exp.add(t.dataset.id):S.exp.delete(t.dataset.id);$('#ec').textContent=S.exp.size+' selected'}
 else if(t.id=='im'){S.set.icon=t.checked?'':S.set.acc;persist();theme();render()}});
$('#fAudio').onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)addFiles(f)};
$('#fFolder').onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)addFiles(f)};
$('#fBackup').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importBox(f)};
$('#fImg').onchange=async e=>{const f=e.target.files[0];e.target.value='';const t=S.imgFor;if(!f||!t)return;const b=await shrink(f);
 if(t.k=='album')S.covers[t.n]=b;else if(t.k=='artist')S.artImgs[t.n]=b;else for(const id of t.ids){const s=by(id);s.cv=b;await dbPut(s)}
 await persist();if(t.k!='artist'&&!(S.sheet&&S.sheet.t=='songedit'))S.sheet=null;media();refreshCover();toast('Image updated')};
(async()=>{const k=await kvGet('app');if(k){S.covers=k.covers||{};S.artImgs=k.artImgs||{};S.pins=k.pins||[];S.lists=k.lists||[];S.liked=k.liked||[];Object.assign(S.set,k.set);if(S.set.name=='Tunebox')S.set.name='mp3s';if((k.set&&k.set.v||1)<2){Object.assign(S.set,{round:7,bo:16,theme:'light',bg:'',v:2});persist()}}
 S.songs=await dbAll();S.log=await kvGet('log')||{};S.counts=await kvGet('counts')||{};S.pos=await kvGet('pos')||{};au.defaultPlaybackRate=au.playbackRate=S.set.speed||1;
 const rs=await kvGet('resume'),rsS=rs&&by(rs.id);
 if(rsS){S.queue=(rs.q||[]).filter(by);if(!S.queue.length)S.queue=[rs.id];S.qi=Math.max(0,S.queue.indexOf(rs.id));S.shuf=!!rs.shuf;S.rep=rs.rep||0;S.cur=rs.id;
  curUrl=URL.createObjectURL(rsS.blob);au.src=curUrl;startAt=rs.t>3&&rs.t<(rsS.dur||1e9)-3?rs.t:0;lastT=startAt;pc={id:rs.id,acc:0,done:false}}
 theme();mediaInit();render();navigator.storage?.persist?.();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})();
