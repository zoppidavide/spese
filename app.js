import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,deleteDoc} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';

/* ================= utilità ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F2=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',useGrouping:'always'});
const F0=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0,minimumFractionDigits:0,useGrouping:'always'});
const N0=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0,useGrouping:'always'});
const f2=v=>F2.format(v),f0=v=>F0.format(Math.round(v)),n0=v=>N0.format(Math.round(v));
const pct=v=>Math.round(Math.abs(v)*100)+'%';
const MN=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const MS=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const WD=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const curM=()=>today().slice(0,7);
const dim=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()};
const addM=(k,n)=>{let[y,m]=k.split('-').map(Number);m+=n;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return y+'-'+pad(m)};
const mName=k=>MN[+k.slice(5)-1];
const mLabel=k=>cap(mName(k))+' '+k.slice(0,4);
const dShort=s=>+s.slice(8)+' '+MS[+s.slice(5,7)-1];
const wday=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).getDay()};
const sum=a=>a.reduce((s,i)=>s+i.a,0);
const nPos=a=>a.filter(i=>i.a>0).length;
const uidGen=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const b64e=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64d=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const num=s=>{s=String(s).trim().replace(/[€\s]/g,'');if(!s)return NaN;if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return parseFloat(s)};

/* ================= categorie ================= */
const CAT={
  'Spesa':['🛒','#9fe8ec'],'Ristoranti':['🍽️','#f2e49b'],'Bar e caffè':['☕','#f3d3ae'],'Trasporti':['🚇','#a9c8ff'],
  'Auto e moto':['🛵','#f6bfa6'],'Casa':['🏠','#f5b8d0'],'Bollette':['💡','#cdf29a'],'Abbonamenti':['🔁','#c4b5f6'],
  'Shopping':['🛍️','#e8f08f'],'Salute':['🩺','#f6b9c4'],'Svago':['🎬','#b9bff6'],'Viaggi':['✈️','#9fe3c4'],
  'Sport':['🏋️','#a8e0f0'],'Regali':['🎁','#f7c4e2'],'Persone':['👥','#d4d4d8'],'Donazioni':['🤝','#f0d9a0'],'Altro':['🏷️','#c7ccd1']};
const PAL=['#9fe8ec','#f2e49b','#a9c8ff','#f6bfa6','#c4b5f6','#cdf29a','#f5b8d0','#9fe3c4'];
const hash=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const catI=c=>CAT[c]||['🏷️',PAL[hash(c)%PAL.length]];
const RULES=[
 ['Abbonamenti',/netflix|spotify|disney|dazn|prime video|apple\.com|icloud|youtube|now tv|\bsky\b|openai|chatgpt|anthropic|claude|adobe|figma|notion|audible|satispay (metal|plus)/],
 ['Bollette',/\benel\b|\ba2a\b|\bhera\b|\biren\b|edison|plenitude|acea|sorgenia|\btim\b|vodafone|windtre|iliad|fastweb|ho\.? ?mobile|bollett|pagopa/],
 ['Ristoranti',/ristor|pizz|sorbillo|trattor|osteria|sushi|deliveroo|glovo|just ?eat|uber ?eats|mcdonald|burger|bistrot|\bpub\b|poke|panino|wakaba|raito|pagoda|pasteria|kebab|l[öo]wengrube|birra|qodeup|starbucks|kfc|enoteca|aperitiv|ramen|tavola|restaurant|raviol|rossopomodoro|birrific|polleria|gineria|croque|grill|cucina|kitchen|food|dumpling|trattoria|braceria|piadin|focacc/],
 ['Spesa',/esselunga|\bcoop\b|conad|carrefour|\bcrf\b|\blidl\b|eurospin|\bpam\b|\biper\b|supermerc|bennet|\baldi\b|penny|naturasi|\bunes\b|tigros|despar|\bcrai\b|il gigante|famila|todis|crifrutta|frutta|mercato|too good to go|\bmarket\b/],
 ['Bar e caffè',/caff|\bbar\b|panific|pasticc|dolce|dooolce|bakery|gelat|laboratory|martinucci|battistini|cornett|forno|euroristoro|dolc|caffetteria/],
 ['Trasporti',/\batm\b|cless ticket|trenitalia|\bitalo\b|trainline|trenord|taxi|\buber\b|free ?now|\bbolt\b|\blime\b|metro|flixbus|mobike|\bdott\b|cooltra|\bmiles\b|sharing/],
 ['Auto e moto',/\beni\b|enilive|\bq8\b|tamoil|\besso\b|\bshell\b|carburant|benzin|assicuraz|autostrad|telepass|parchegg|officina|gommist|tucano|motorino|\bmoto\b/],
 ['Viaggi',/ryanair|easyjet|ita airways|wizz|vueling|booking|airbnb|hotel|expedia|hostel|ostello/],
 ['Salute',/farmac|medic|dentist|ospedal|policlinico|clinic|ottic|analisi|sanitar|parafarm/],
 ['Sport',/fitinn|palestra|\bgym\b|decathlon|piscina/],
 ['Shopping',/amazon|vinted|zalando|\bzara\b|h&m|uniqlo|mediaworld|unieuro|euronics|xiaomi|apple store|shein|ebay|primark|\bovs\b|sephora|douglas|az store|bazar|ikea|\bdm\b|dm-fil|tiger|flying tiger|muji/],
 ['Svago',/ticketone|cinema|teatro|concert|museo|parco|libreria|feltrinelli|mondadori|steam|playstation|nintendo|vivaticket|avvenimenti|tabacch|vape/],
 ['Donazioni',/donazion|fraternit|associazione|onlus|colletta|parrocchia/],
 ['Casa',/affitto|condomin|leroy|brico|tecnomat|fiori|piante/],
 ['Regali',/regalo|\bgift sent\b/]];
const norm=t=>String(t||'').toLowerCase().replace(/\d+/g,' ').replace(/[^a-zà-ù&\s.]/g,' ').replace(/\s+/g,' ').trim().split(' ').slice(0,3).join(' ');
function learned(){const m={};Object.keys(months).sort().forEach(k=>months[k].forEach(i=>{const n=norm(i.t);if(n&&i.u)m[n]=i.c}));return m}
function rule(text){const s=' '+String(text||'').toLowerCase()+' ';for(const[c,r]of RULES)if(r.test(s))return c;return null}
function guess(t,lm,extra){const n=norm(t);if(n&&lm&&lm[n])return lm[n];return rule(t+' '+(extra||''))||'Altro'}
function catList(){const set=new Set(Object.keys(CAT));Object.values(months).forEach(a=>a.forEach(i=>set.add(i.c)));return[...set]}

/* ================= stato e salvataggio ================= */
let fbApp=null,auth=null,fs=null,uid=null,unsubs=[],settings=null,months={},ready=false,unlocked=false,view=curM(),tab='tracker',S=null;
const fail=e=>{console.error(e);toast(e&&e.code==='permission-denied'?'Accesso negato: controlla le regole di Firestore.':'Salvataggio non riuscito. Riprova.')};
function saveMonth(k){const it=months[k],ref=doc(fs,'users',uid,'months',k);(it&&it.length?setDoc(ref,{items:it}):deleteDoc(ref)).catch(fail)}
function saveSettings(){setDoc(doc(fs,'users',uid,'meta','settings'),JSON.parse(JSON.stringify(settings))).catch(fail)}
function addItems(list){const ks=new Set();for(const it of list){const k=it.d.slice(0,7);(months[k]=months[k]||[]).push(it);ks.add(k)}ks.forEach(saveMonth);render()}
function removeItem(id){for(const k in months){const i=months[k].findIndex(x=>x.id===id);if(i>-1){const[it]=months[k].splice(i,1);saveMonth(k);return it}}}
function findItem(id){for(const k in months){const it=months[k].find(x=>x.id===id);if(it)return it}}
const budgetFor=k=>{const b=settings?.budgets?.[k];return b!=null?b:(settings?.budget||0)};

/* ================= calcoli ================= */
function stats(k){
  const items=months[k]||[],days=dim(k),tk=curM(),cur=k===tk,fut=k>tk,day=cur?+today().slice(8):fut?0:days;
  const B=budgetFor(k),total=sum(items);
  const prev=Object.keys(months).filter(x=>x<k&&months[x].length).sort().slice(-6);
  const upTo=(x,d)=>(months[x]||[]).reduce((s,i)=>+i.d.slice(8)<=d?s+i.a:s,0);
  const avg=prev.length?prev.reduce((s,x)=>s+sum(months[x]),0)/prev.length:null;
  const avgTo=prev.length?(cur?prev.reduce((s,x)=>s+upTo(x,day),0)/prev.length:avg):null;
  const totalTo=cur?upTo(k,day):total;
  const pace=B*day/days,left=cur?days-day+1:0;
  const cats={},cn={};items.forEach(i=>{cats[i.c]=(cats[i.c]||0)+i.a;if(i.a>0)cn[i.c]=(cn[i.c]||0)+1});
  const pc={};prev.forEach(x=>months[x].forEach(i=>{if(!cur||+i.d.slice(8)<=day)pc[i.c]=(pc[i.c]||0)+i.a}));
  for(const c in pc)pc[c]/=prev.length;
  return{k,items,days,cur,fut,day,B,total,totalTo,prev,avg,avgTo,pace,left,cats,cn,pc};
}
function status(s){
  if(s.fut)return{tone:'info',chip:'Non iniziato'};
  if(!s.B)return{tone:'info',chip:'Senza budget'};
  if(!s.cur)return s.total<=s.B?{tone:'ok',chip:'Nel budget'}:{tone:'bad',chip:'Sforato'};
  if(s.total>s.B)return{tone:'bad',chip:'Budget superato'};
  if(s.total>s.pace*1.08)return{tone:'warn',chip:'Ritmo alto'};
  return{tone:'ok',chip:'In linea'};
}
function insights(s){
  const out=[],nm=mName(s.k);
  if(s.fut)return['Questo mese non è ancora iniziato: puoi già registrare spese previste.'];
  if(!s.items.length)return[s.cur?'Ancora nessuna spesa questo mese.':`Nessuna spesa registrata a ${nm}.`,'Importa l’estratto conto Satispay per riempire i mesi e avere la media di confronto.'];
  const rem=s.B-s.total;
  if(s.cur&&s.B){
    const proj=s.day>=5?s.total/s.day*s.days:null;
    if(rem<0)out.push(`Hai superato il budget di ${f0(-rem)} con ${s.left} giorni ancora davanti.`);
    else if(s.total>s.pace*1.08)out.push(`Stai spendendo più veloce del previsto: sei ${f0(s.total-s.pace)} sopra il ritmo del budget${proj?` e a questo passo chiuderesti intorno a ${f0(proj)}`:''}.`);
    else out.push(`Sei ${f0(Math.max(0,s.pace-s.total))} sotto il ritmo del budget: ottimo lavoro.`);
  }else if(!s.cur&&s.B){
    out.push(rem>=0?`A ${nm} sei rimasto nel budget, con ${f0(rem)} avanzati.`:`A ${nm} hai sforato il budget di ${f0(-rem)}.`);
  }
  if(s.avgTo){const d=(s.totalTo-s.avgTo)/s.avgTo;if(Math.abs(d)>=.05)out.push(`${s.cur?'A questo punto del mese':'In tutto'} hai speso il ${pct(d)} ${d>0?'in più':'in meno'} della tua media.`)}
  const d=Object.keys({...s.cats,...s.pc}).map(c=>({c,v:s.cats[c]||0,a:s.pc[c]||0,d:(s.cats[c]||0)-(s.pc[c]||0)}));
  const up=d.filter(x=>x.c!=='Altro'&&x.a&&x.d>Math.max(15,x.a*.25)).sort((a,b)=>b.d-a.d)[0];
  if(up)out.push(`${up.c} sale a ${f0(up.v)}, ${f0(up.d)} più del solito.`);
  const dn=d.filter(x=>x.c!=='Altro'&&x.a&&-x.d>Math.max(15,x.a*.25)).sort((a,b)=>a.d-b.d)[0];
  if(dn)out.push(`Su ${dn.c} invece stai risparmiando ${f0(-dn.d)}.`);
  const byDay={};s.items.forEach(i=>{if(i.a>0)byDay[i.d]=(byDay[i.d]||0)+i.a});
  const bd=Object.entries(byDay).sort((a,b)=>b[1]-a[1])[0];
  if(bd&&out.length<5)out.push(`Il giorno più costoso è stato ${WD[wday(bd[0])]} ${+bd[0].slice(8)}, con ${f0(bd[1])}.`);
  const sub=s.items.filter(i=>i.c==='Abbonamenti'&&i.a>0);
  if(sub.length>=2&&out.length<5)out.push(`Gli abbonamenti valgono ${f0(sum(sub))} (${[...new Set(sub.map(i=>i.t.split(/[*\s/]/)[0]))].slice(0,4).join(', ')}).`);
  const bp=s.items.reduce((t,i)=>t+(i.bp||0),0);
  if(bp>=10&&out.length<6)out.push(`${f0(bp)} li hai pagati con buoni pasto o benefit.`);
  return out.slice(0,6);
}

/* ================= render ================= */
function render(){
  if(!unlocked)return;
  S=stats(view);
  $$('.mlbl').forEach(e=>e.textContent=mLabel(view));
  $$('.mnext').forEach(b=>b.disabled=view>=curM());
  renderTracker(S);renderCats(S);renderSet();
}
function renderTracker(s){
  const st=status(s);const c=$('#chip');c.className='chip '+st.tone;c.textContent=st.chip;
  const rem=s.B-s.total;
  $('#gL').textContent=!s.B?'Speso':rem>=0?(s.cur?'Ti restano':'Avanzati'):'Oltre il budget';
  $('#gV').innerHTML=(!s.B?f0(s.total):f0(Math.abs(rem))).replace('€','<small>€</small>');
  const pd=$('#perDay');
  if(!s.B){pd.querySelector('b').textContent='Nessun budget impostato';pd.querySelector('span').textContent='Tocca «Modifica budget» per sapere quanto puoi spendere';}
  else if(s.cur&&rem>0){pd.querySelector('b').textContent=`${f2(rem/s.left)} al giorno`;pd.querySelector('span').textContent=`per restare nei ${f0(s.B)} · fino al ${s.days} ${mName(s.k)}`}
  else if(s.cur){pd.querySelector('b').textContent=`Budget superato di ${f0(-rem)}`;pd.querySelector('span').textContent=`Mancano ${s.left} giorni: da qui conviene limitarsi all’essenziale`}
  else if(s.fut){pd.querySelector('b').textContent=`Budget di ${f0(s.B)}`;pd.querySelector('span').textContent='Il mese non è ancora iniziato'}
  else{pd.querySelector('b').textContent=`${f0(s.total)} su ${f0(s.B)}`;pd.querySelector('span').textContent=`Mese chiuso · ${pct(s.total/s.B)} del budget`}
  drawGauge(s,st.tone);
  // confronto
  const d=s.avgTo?(s.totalTo-s.avgTo)/s.avgTo:null;
  const pk=addM(s.k,-1),pt=months[pk]?.length?sum(months[pk]):null;
  $('#stats').innerHTML=`<div><span>${s.cur?'Speso finora':'Speso'}</span><b>${f0(s.total)}</b></div><div><span>vs media</span><b class="${d==null?'':d>0?'up':'dn'}">${d==null?'—':(d>0?'↑ ':'↓ ')+pct(d)}</b></div><div><span>${esc(cap(mName(pk)))}</span><b>${pt==null?'—':f0(pt)}</b></div>`;
  $('#cnote').textContent=s.avg==null?'Servono i mesi precedenti per la media: importa l’estratto conto Satispay.':s.cur?`A questo punto del mese di solito eri a ${f0(s.avgTo)}. La linea tratteggiata è la media mensile degli ultimi ${s.prev.length} mesi: ${f0(s.avg)}.`:`La linea tratteggiata è la media dei ${s.prev.length} mesi precedenti: ${f0(s.avg)}.`;
  drawBars(s);
  $('#insP').textContent=insights(s).join(' ');
  const rec=[...s.items].sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0)).slice(0,6);
  $('#recent').innerHTML=rec.length?rec.map(rowHTML).join(''):`<div class="empty"><b>Ancora niente qui</b>Tocca + per aggiungere una spesa o importare l’estratto conto.</div>`;
  $('#allB').hidden=s.items.length<=6;
}
function rowHTML(i){const[e,c]=catI(i.c);return`<button class="row" data-id="${esc(i.id)}"><span class="ico" style="background:${c}">${e}</span><span><span class="t" style="display:block">${esc(i.t||i.c)}</span><span class="s" style="display:block">${dShort(i.d)} · ${esc(i.c)}${i.n?' · '+esc(i.n):''}</span></span><span class="a num${i.a<0?' neg':''}">${i.a<0?'+'+f2(-i.a):f2(i.a)}${i.a<0?'<small>rimborso</small>':''}</span></button>`}

function drawGauge(s,tone){
  const N=21,cx=170,cy=172,r1=112,r2=150,svg=$('#gauge');
  const fr=s.B?Math.max(0,Math.min(1,(s.B-s.total)/s.B)):0;
  const on=Math.round(fr*N),col=tone==='bad'?'var(--bad)':tone==='warn'?'var(--warn)':'var(--ok)';
  let g='';
  for(let i=0;i<N;i++){const a=Math.PI-(i+.5)/N*Math.PI,c=Math.cos(a),sn=Math.sin(a);
    g+=`<line x1="${(cx+r1*c).toFixed(1)}" y1="${(cy-r1*sn).toFixed(1)}" x2="${(cx+r2*c).toFixed(1)}" y2="${(cy-r2*sn).toFixed(1)}" stroke="${i<on?col:'#2c2c2e'}" stroke-width="15" stroke-linecap="round"/>`}
  if(s.cur&&s.B){const ef=1-s.day/s.days,a=Math.PI-ef*Math.PI;g+=`<circle cx="${(cx+164*Math.cos(a)).toFixed(1)}" cy="${(cy-164*Math.sin(a)).toFixed(1)}" r="4.5" fill="var(--lime)"/>`}
  svg.innerHTML=g;
}
function drawBars(s){
  const svg=$('#bars'),W=svg.clientWidth||340,H=150;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const ks=[...s.prev,s.k],vals=ks.map(k=>k===s.k?s.total:sum(months[k]));
  const proj=s.cur&&s.day>=5&&s.total>0?s.total/s.day*s.days:null;
  const max=Math.max(...vals,proj||0,s.avg||0,1)*1.12,top=18,bot=22,h=H-top-bot;
  const bw=Math.min(34,W/ks.length*.45),step=W/ks.length;
  const y=v=>top+h*(1-v/max);let g='';
  const tops=[];
  ks.forEach((k,i)=>{const x=step*i+step/2,v=Math.max(0,vals[i]),last=k===s.k;
    if(last&&proj)g+=`<rect x="${x-bw/2}" y="${y(proj)}" width="${bw}" height="${top+h-y(proj)}" rx="8" fill="none" stroke="var(--lime)" stroke-opacity=".5" stroke-dasharray="4 4"/>`;
    g+=`<rect x="${x-bw/2}" y="${y(v)}" width="${bw}" height="${Math.max(2,top+h-y(v))}" rx="8" fill="${last?'var(--lime)':'#48484a'}"/>`;
    g+=`<text x="${x}" y="${H-5}" text-anchor="middle"${last?' style="fill:#fff;font-weight:600"':''}>${MS[+k.slice(5)-1]}</text>`;
    g+=`<text x="${x}" y="${y(v)-6}" text-anchor="middle" style="font-size:11px${last?';fill:#fff':''}">${n0(v)}</text>`;
    tops.push([x,y(v)]);
  });
  if(s.avg){const ya=y(s.avg);g=`<line x1="0" x2="${W}" y1="${ya}" y2="${ya}" stroke="var(--lime)" stroke-opacity=".7" stroke-dasharray="3 5"/>`+g}
  svg.innerHTML=g;
}
const barsRO=new ResizeObserver(()=>{if(S&&unlocked)drawBars(S)});barsRO.observe($('#bars'));

function renderCats(s){
  const pos=s.items.filter(i=>i.a>0);
  $('#rTot').textContent=f0(s.total);
  const d=s.avgTo?(s.totalTo-s.avgTo)/s.avgTo:null;
  const rc=$('#rCmp');rc.className=d==null?'mu':d>0?'up':'dn';rc.textContent=d==null?'':`${d>0?'↑':'↓'} ${pct(d)} vs media`;
  const list=Object.keys({...s.cats,...s.pc}).map(c=>({c,v:s.cats[c]||0,a:s.pc[c]||0,n:s.cn[c]||0})).filter(x=>x.v>0||x.a>5).sort((a,b)=>b.v-a.v||b.a-a.a);
  drawRing(list.filter(x=>x.v>0));
  $('#catList').innerHTML=list.length?list.map(x=>{const[e,col]=catI(x.c);const dd=x.v-x.a;
    const sub=x.a?(Math.abs(dd)<Math.max(5,x.a*.1)?'come al solito':`${dd>0?'↑':'↓'} ${f0(Math.abs(dd))} sul solito`):'';
    const cls=x.a&&dd>Math.max(15,x.a*.25)?'up':x.a&&-dd>Math.max(15,x.a*.25)?'dn':'';
    return`<button class="row" data-cat="${esc(x.c)}"><span class="ico" style="background:${col}">${e}</span><span><span class="t" style="display:block">${esc(x.c)}</span><span class="s ${cls}" style="display:block">${x.n} ${x.n===1?'spesa':'spese'}${sub?' · '+esc(sub):''}</span></span><span class="a num">${f2(x.v)}<span class="chev">›</span></span></button>`}).join('')
    :`<div class="empty"><b>Nessuna spesa a ${esc(mName(s.k))}</b>Le categorie appaiono appena registri o importi delle spese.</div>`;
  void pos;
}
function drawRing(list){
  const svg=$('#ring'),cx=160,cy=160,R=122,SW=38;
  if(!list.length){svg.innerHTML=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#1c1c1e" stroke-width="${SW}"/>`;return}
  let items=list.slice(0,10);
  if(list.length>10){const rest=list.slice(9);items=list.slice(0,9).concat([{c:'Altre',v:rest.reduce((t,x)=>t+x.v,0),other:true}])}
  const tot=items.reduce((t,x)=>t+x.v,0),capA=(SW/2)/R*180/Math.PI,gap=items.length>1?capA*2+5:0;
  const avail=Math.max(0,360-gap*items.length);
  let a0=-90+gap/2,g='';
  const pt=a=>{const r=a*Math.PI/180;return[cx+R*Math.cos(r),cy+R*Math.sin(r)]};
  items.forEach(x=>{
    const span=items.length===1?359.9:x.v/tot*avail,a1=a0+Math.max(span,.01);
    const[x0,y0]=pt(a0),[x1,y1]=pt(a1),[e,col]=x.other?['+','#8e8e93']:catI(x.c);
    g+=`<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${span>180?1:0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" fill="none" stroke="${col}" stroke-width="${SW}" stroke-linecap="round"/>`;
    const[mx,my]=pt((a0+a1)/2);g+=`<text x="${mx.toFixed(1)}" y="${my.toFixed(1)}">${esc(e)}</text>`;
    a0=a1+gap;
  });
  svg.innerHTML=g;
}
function renderSet(){
  $('#sBudV').textContent=settings?.budget?f0(settings.budget)+' / mese':'Non impostato';
  $('#sFaceV').textContent=passkeyId()?'Attivo':'Disattivo';
  $('#sLock').value=String(settings?.lockMin??5);
  $('#sMail').textContent=auth?.currentUser?.email||'';
}

/* ================= navigazione ================= */
function setTab(t){tab=t;['tracker','cats','set'].forEach(x=>$('#tab-'+x).hidden=x!==t);$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));scrollTo(0,0);if(t==='tracker'&&S)drawBars(S)}
$$('.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
$$('.mprev').forEach(b=>b.onclick=()=>{view=addM(view,-1);render()});
$$('.mnext').forEach(b=>b.onclick=()=>{if(view<curM()){view=addM(view,1);render()}});
document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c)c.closest('dialog').close()});
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
const open=id=>{const d=$(id);if(!d.open)d.showModal()};

/* ================= lista spese ================= */
let listCat=null;
function openList(cat){listCat=cat;$('#lQ').value='';
  const s=S;const it=cat?s.items.filter(i=>i.c===cat):s.items;
  $('#lT').textContent=cat||'Spese di '+mName(s.k);
  const ic=$('#lIco');ic.hidden=!cat;if(cat){const[e,c]=catI(cat);ic.textContent=e;ic.style.background=c}
  const a=cat?s.pc[cat]:null;
  $('#lS').textContent=`${f2(sum(it))} · ${nPos(it)} ${nPos(it)===1?'spesa':'spese'}`+(a?` · di solito ${f0(a)}${s.cur?' a oggi':''}`:'');
  listRows();open('#dList');
}
function listRows(){const q=$('#lQ').value.trim().toLowerCase();
  const it=(listCat?S.items.filter(i=>i.c===listCat):S.items).filter(i=>!q||(i.t+' '+(i.n||'')+' '+i.c).toLowerCase().includes(q)).sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0));
  $('#lRows').innerHTML=it.length?it.map(rowHTML).join(''):'<div class="empty">Nessuna spesa trovata.</div>'}
$('#lQ').oninput=listRows;
$('#allB').onclick=()=>openList(null);
$('#catList').onclick=e=>{const b=e.target.closest('[data-cat]');if(b)openList(b.dataset.cat)};
document.addEventListener('click',e=>{const b=e.target.closest('.row[data-id]');if(b){const it=findItem(b.dataset.id);if(it){$('#dList').close();openAdd(it)}}});

/* ================= aggiungi / modifica ================= */
let edit=null,catPicked='Altro',catTouched=false;
function paintCats(){$('#aCats').innerHTML=catList().map(c=>{const[e,col]=catI(c);return`<button type="button" class="${c===catPicked?'on':''}" data-c="${esc(c)}"><i style="background:${col}">${e}</i>${esc(c)}</button>`}).join('');
  const w=$('#aAllW');if(edit&&edit.c!==catPicked&&norm(edit.t)){const n=allSame(edit).length;w.hidden=n<2;$('#aAllT').textContent=`Applica a tutte le ${n} spese «${edit.t}»`}else w.hidden=true}
const allSame=it=>{const n=norm(it.t),o=[];for(const k in months)months[k].forEach(i=>{if(norm(i.t)===n)o.push(i)});return o};
function openAdd(it){
  edit=it||null;catTouched=!!it;catPicked=it?it.c:'Altro';$('#aAll').checked=true;
  $('#aT').textContent=it?'Modifica spesa':'Nuova spesa';
  $('#aAmt').value=it?String(it.a).replace('.',','):'';$('#aDesc').value=it?.t||'';
  $('#aDate').value=it?.d||(view===curM()?today():view+'-01');
  $('#aDel').hidden=!it;paintCats();open('#dAdd');if(!it)setTimeout(()=>$('#aAmt').focus(),60);
}
$('#aCats').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;catPicked=b.dataset.c;catTouched=true;paintCats()};
$('#aDesc').oninput=()=>{if(catTouched)return;catPicked=guess($('#aDesc').value,learned());paintCats()};
$('#fAdd').onsubmit=e=>{e.preventDefault();
  const a=num($('#aAmt').value),d=$('#aDate').value;
  if(!isFinite(a)||a===0){toast('Scrivi un importo valido');return}
  const it={...(edit||{}),id:edit?.id||uidGen(),d,a:Math.round(a*100)/100,t:$('#aDesc').value.trim(),c:catPicked,s:edit?.s||'m',ts:edit?.ts||Date.now()};
  if((edit&&edit.c!==catPicked)||(!edit&&catTouched))it.u=1;
  const bulk=edit&&edit.c!==catPicked&&!$('#aAllW').hidden&&$('#aAll').checked?allSame(edit):[];
  if(edit)removeItem(edit.id);
  if(bulk.length){const ks=new Set();bulk.forEach(i=>{if(i.id!==it.id){i.c=catPicked;i.u=1;ks.add(i.d.slice(0,7))}});ks.forEach(saveMonth)}
  addItems([it]);$('#dAdd').close();
  if(d.slice(0,7)!==view&&d.slice(0,7)<=curM()){view=d.slice(0,7);render()}
  toast(edit?(bulk.length>1?`Categoria aggiornata su ${bulk.length} spese`:'Spesa aggiornata'):`${f2(it.a)} in ${it.c}`);
};
$('#aDel').onclick=()=>{const it=removeItem(edit.id);$('#dAdd').close();render();toast('Spesa eliminata','Annulla',()=>addItems([it]))};
$('#fab').onclick=()=>open('#dMenu');
$('#mAdd').onclick=()=>{$('#dMenu').close();openAdd()};
$('#mImp').onclick=()=>{$('#dMenu').close();openImp()};

/* ================= budget ================= */
let bMode='all';
function openBud(){
  const k=view,ex=settings?.budgets?.[k];
  bMode=ex!=null?'one':'all';
  $('#bAmt').value=String(budgetFor(k)||'').replace('.',',');
  $('#bOne').textContent='Solo '+mName(k);
  const s=stats(k),q=[];if(s.avg)q.push(['Media ultimi mesi',s.avg]);if(settings?.budget&&ex!=null)q.push(['Budget abituale',settings.budget]);
  $('#bQk').innerHTML=q.map(([l,v])=>`<button type="button" data-v="${Math.round(v)}">${l}: ${f0(v)}</button>`).join('');
  $('#bReset').hidden=ex==null;segBud();open('#dBud');
}
function segBud(){$$('#bSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===bMode));
  $('#bHint').textContent=bMode==='all'?`Vale da ${mName(view)} in poi e per i mesi senza un budget dedicato.`:`Cambia solo ${mName(view)} ${view.slice(0,4)}: gli altri mesi restano con il budget abituale.`}
$('#bSeg').onclick=e=>{const b=e.target.closest('[data-v]');if(b){bMode=b.dataset.v;segBud()}};
$('#bQk').onclick=e=>{const b=e.target.closest('[data-v]');if(b)$('#bAmt').value=b.dataset.v};
$('#fBud').onsubmit=e=>{e.preventDefault();const b=num($('#bAmt').value);if(!(b>0)){toast('Scrivi un importo valido');return}
  settings={...settings,budgets:{...(settings.budgets||{})}};
  if(bMode==='all'){
    // i mesi precedenti senza un budget dedicato mantengono quello che avevano
    const oldB=settings.budget;if(oldB&&oldB!==b)Object.keys(months).forEach(k=>{if(k<view&&settings.budgets[k]==null)settings.budgets[k]=oldB});
    settings.budget=b;delete settings.budgets[view];
  }else settings.budgets[view]=b;
  saveSettings();$('#dBud').close();render();toast('Budget aggiornato')};
$('#bReset').onclick=()=>{settings={...settings,budgets:{...(settings.budgets||{})}};delete settings.budgets[view];saveSettings();$('#dBud').close();render();toast('Eccezione rimossa')};
$('#editBud').onclick=openBud;$('#sBudB').onclick=openBud;

/* ================= import ================= */
const pad2=pad;
const serial2ymd=n=>{const d=new Date(Date.UTC(1899,11,30)+Math.floor(n)*864e5);return d.getUTCFullYear()+'-'+pad2(d.getUTCMonth()+1)+'-'+pad2(d.getUTCDate())};
const reDMY=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/,reYMD=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/;
const ymd=(y,m,d)=>m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate()?`${y}-${pad(m)}-${pad(d)}`:null;
const MONW={gen:1,jan:1,feb:2,mar:3,apr:4,mag:5,may:5,giu:6,jun:6,lug:7,jul:7,ago:8,aug:8,set:9,sep:9,sept:9,ott:10,oct:10,nov:11,dic:12,dec:12};
function pDate(v,ord){
  if(typeof v==='number')return v>20000&&v<80000?serial2ymd(v):null;
  if(v instanceof Date)return isNaN(v)?null:v.getFullYear()+'-'+pad(v.getMonth()+1)+'-'+pad(v.getDate());
  const s=String(v||'').trim().replace(/^"|"$/g,'');let m;
  if(m=s.match(reYMD))return ymd(+m[1],+m[2],+m[3]);
  if(m=s.match(reDMY)){let a=+m[1],b=+m[2],y=+m[3];if(y<100)y+=2000;return ord==='mdy'?ymd(y,a,b):ymd(y,b,a)}
  if(m=s.toLowerCase().match(/^(\d{1,2})\s+([a-zà-ù]{3,})\.?\s+(\d{4})/)){const mo=MONW[m[2].slice(0,3)];if(mo)return ymd(+m[3],mo,+m[1])}
  if(m=s.toLowerCase().match(/^([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/)){const mo=MONW[m[1].slice(0,3)];if(mo)return ymd(+m[3],mo,+m[2])}
  if(/^\d{5}([.,]\d+)?$/.test(s))return pDate(parseFloat(s.replace(',','.')));
  return null}
const MINUS=/[\u2212\u2012\u2013\u2014\uFE63\uFF0D]/g;
const decOf=vals=>{const c=vals.filter(v=>typeof v==='string').map(v=>v.replace(/[^\d,.]/g,''));return c.filter(v=>/,\d{1,2}$/.test(v)).length>c.filter(v=>/\.\d{1,2}$/.test(v)).length?',':'.'};
function pAmt(v,dec){if(typeof v==='number')return isFinite(v)?v:null;let t=String(v||'').replace(MINUS,'-').replace(/[^\d,.\-()]/g,'');if(!/\d/.test(t))return null;const neg=/-|\(/.test(t);t=t.replace(/[()\-]/g,'');
  t=dec===','?t.replace(/\./g,'').replace(',','.'):t.replace(/,/g,'');const x=parseFloat(t);return isFinite(x)?(neg?-x:x):null}
function parseCSV(text){
  text=text.replace(/^﻿/,'');
  const lines=text.split(/\r?\n/).filter(l=>l.trim()).slice(0,40),cnt=(l,ch)=>l.split(ch).length-1;
  const delim=[';','\t',','].map(ch=>[ch,lines.reduce((s,l)=>s+Math.min(cnt(l,ch),30),0)]).sort((a,b)=>b[1]-a[1])[0][0];
  const out=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
    else if(ch==='"')q=true;else if(ch===delim){row.push(f);f=''}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(f);out.push(row);row=[];f=''}
    else f+=ch}
  if(f||row.length){row.push(f);out.push(row)}
  return out.map(r=>r.map(c=>c.trim())).filter(r=>r.some(c=>c));
}
let XLSXp=null;
function loadXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);
  return XLSXp=XLSXp||new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>{XLSXp=null;ko(new Error('xlsx'))};document.head.append(s)})}

/* --- Satispay --- */
const SYN={d:['date','data','data e ora','data operazione'],n:['name','nome','esercente','controparte'],de:['description','descrizione','causale'],a:['amount','importo'],t:['type','tipo','tipologia'],s:['status','stato'],mv:['meal vouchers','buoni pasto'],be:['benefits','benefit'],fb:['flexben','flex ben']};
const hnorm=x=>String(x??'').replace(/^\uFEFF/,'').replace(/[\u0000"]/g,'').toLowerCase().trim();
function satIdx(h){const l=h.map(hnorm),I={};for(const k in SYN)I[k]=l.findIndex(x=>SYN[k].includes(x));I.id=l.findIndex(x=>/^id\b/.test(x));return I}
const isSat=h=>{const I=satIdx(h);return I.d>=0&&I.n>=0&&I.a>=0&&I.t>=0&&I.s>=0};
const junkNote=s=>!s||/^(manual|recurring|round-up|instant|inviato con satispay)$/i.test(s)||/^@/.test(s)||/^[0-9a-f-]{16,}$/i.test(s)||/^[a-z0-9]{18,}$/i.test(s)||/^ATMRCT/i.test(s)||/^\d{6,}$/.test(s)||/^[A-Z0-9]{6,8}$/.test(s)||(!/\s/.test(s)&&(s.match(/\d/g)||[]).length>=4);
function satRows(rows,inclPers){
  const I=satIdx(rows[0]),idI=I.id;
  const dec=decOf(rows.slice(1).map(r=>r[I.a]));
  let ord='dmy';for(const r of rows.slice(1,300)){const m=String(r[I.d]??'').match(reDMY);if(m){if(+m[1]>12){ord='dmy';break}if(+m[2]>12){ord='mdy';break}}}
  const lm=learned(),seenX=new Set(),seenK=new Set();
  Object.values(months).forEach(a=>a.forEach(i=>{if(i.x)seenX.add(i.x);seenK.add(i.d+'|'+i.a.toFixed(2)+'|'+norm(i.t))}));
  const ex={inc:0,int:0,canc:0,pers:0,dup:0,bad:0},ok=[];let persN=0;
  rows.slice(1).forEach((r,j)=>{
    const type=String(r[I.t]||''),st=String(r[I.s]||''),a0=pAmt(r[I.a],dec),d=pDate(r[I.d],ord);
    if(!d||a0==null){ex.bad++;return}
    if(/cancel|annull|rifiut|fallit|failed|declin|❌/i.test(st)){ex.canc++;return}
    const refund=/refund|rimbors|storno/i.test(type);
    if(!refund&&a0>=0){ex.inc++;return}
    if(/savings|salvadanai|money ?box|investment|investiment|adjustment|rettific|aggiust|pension|previdenz|conversion|conversione|to bank|from bank|verso (la |il )?banca|dalla banca|alla banca|points|punti|cashback/i.test(type)){ex.int++;return}
    const toPers=/to person|a (una )?persona|verso (una )?persona|outbound|bonifico in uscita/i.test(type);
    if(toPers||/gift sent|regalo inviato/i.test(type))persN++;
    if(toPers&&!inclPers){ex.pers++;return}
    const x=String(r[idI]||'').trim();
    let name=String(r[I.n]||'').trim(),note=String(r[I.de]||'').trim();
    if(junkNote(note))note='';
    if(!name||name==='-')name='Pagamento con carta';
    const a=Math.round((refund?-Math.abs(a0):-a0)*100)/100;
    const key=d+'|'+a.toFixed(2)+'|'+norm(name);
    if((x&&seenX.has(x))||(!x&&seenK.has(key))){ex.dup++;return}
    if(x)seenX.add(x);seenK.add(key);
    let c;
    if(toPers)c=rule(note)||(lm[norm(name)])||'Persone';
    else if(/gift sent|regalo inviato/i.test(type))c='Regali';
    else if(/pagopa|payment slip|bollettino|mobile top|ricarica/i.test(type))c='Bollette';
    else if(/commission/i.test(type))c='Abbonamenti';
    else c=guess(name,lm,note);
    const bp=[I.mv,I.be,I.fb].reduce((t,k)=>{const v=k>=0?pAmt(r[k],dec):null;return t+(v?Math.abs(v):0)},0);
    const it={id:uidGen()+j.toString(36),d,a,t:name,c,s:'sp',ts:Date.now()-j};
    if(x)it.x=x;if(note)it.n=note.slice(0,80);if(bp&&!refund)it.bp=Math.round(Math.min(bp,a)*100)/100;
    ok.push(it);
  });
  return{ok,ex,persN};
}

/* --- generico --- */
function analyse(rowsAll){
  let hi=0;for(let i=0;i<Math.min(rowsAll.length-1,30);i++){const a=rowsAll[i],b=rowsAll[i+1];if(a.length>=2&&!a.some(c=>pDate(c))&&b.some(c=>pDate(c))&&b.length>=a.length-1){hi=i;break}}
  const head=rowsAll[hi],data=rowsAll.slice(hi+1),nc=Math.max(...rowsAll.slice(hi).map(r=>r.length));
  const H=Array.from({length:nc},(_,i)=>String(head[i]||'Colonna '+(i+1)));
  const col=i=>data.map(r=>r[i]??''),score=(i,fn)=>col(i).slice(0,200).filter(fn).length,by=re=>H.findIndex(h=>re.test(h));
  let dI=by(/data (contabile|operazione)|^data$|^date$|booking|data/i);if(dI<0||score(dI,c=>pDate(c))<data.length*.5)dI=H.map((_,i)=>score(i,c=>pDate(c))).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  let aI=by(/importo|amount|addebit|uscit|debit|valore|totale|€|eur/i);
  if(aI<0||aI===dI)aI=H.map((_,i)=>i===dI?-1:score(i,c=>typeof c==='number'||(/\d/.test(c)&&/^[\s€+\-()\d.,]+$/.test(c)))).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  let tI=by(/descri|causale|dettagl|merchant|esercente|beneficiar|controparte|payee|nome|name|note/i);
  if(tI<0||tI===aI||tI===dI)tI=H.map((_,i)=>i===dI||i===aI?-1:col(i).slice(0,100).reduce((s,c)=>s+String(c).length,0)).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  return{H,data,dI,aI,tI,cI:by(/categ/i)};
}
function genRows(G){
  const dI=+$('#mD').value,aI=+$('#mA').value,tI=+$('#mT').value,cI=+$('#mC').value,data=G.data;
  const vals=data.map(r=>r[aI]??'');
  const dec=decOf(vals);
  let ord='dmy';for(const s of data.map(r=>r[dI])){const m=String(s).match(reDMY);if(m){if(+m[1]>12){ord='dmy';break}if(+m[2]>12){ord='mdy';break}}}
  const amts=vals.map(v=>pAmt(v,dec));
  if(!G.sign){const nz=amts.filter(v=>v);G.sign=nz.filter(v=>v<0).length>nz.length*.3?'neg':'pos'}
  const lm=learned(),seen=new Set();Object.values(months).forEach(a=>a.forEach(i=>seen.add(i.d+'|'+i.a.toFixed(2)+'|'+norm(i.t))));
  const ok=[];let skip=0,dup=0;
  data.forEach((r,j)=>{const d=pDate(r[dI],ord);let a=amts[j];if(!d||a==null||!a){skip++;return}
    if(G.sign==='neg'){if(a>0){skip++;return}a=-a}else if(a<0){skip++;return}
    a=Math.round(a*100)/100;const t=String(r[tI]??'').replace(/\s+/g,' ').slice(0,120);
    const key=d+'|'+a.toFixed(2)+'|'+norm(t);if(seen.has(key)){dup++;return}seen.add(key);
    let c=cI>=0&&r[cI]?String(r[cI]).trim():'';c=c?cap(c):guess(t,lm);
    ok.push({id:uidGen()+j.toString(36),d,a,t,c,s:'c',ts:Date.now()-j})});
  return{ok,skip,dup};
}

/* --- interfaccia import --- */
let IMP=null;
function resetImp(){IMP=null;['#iSat','#iGen','#iPvW','#iGo','#iBack'].forEach(s=>$(s).hidden=true);$('#i1').hidden=false;iMsg('');$('#iFile').value=''}
function openImp(){resetImp();open('#dImp')}
$('#sImpB').onclick=openImp;
function decodeBuf(u8){
  let enc='utf-8',off=0;
  if(u8[0]===0xFF&&u8[1]===0xFE){enc='utf-16le';off=2}else if(u8[0]===0xFE&&u8[1]===0xFF){enc='utf-16be';off=2}
  else{const n=Math.min(u8.length,400);let z0=0,z1=0;for(let i=0;i<n;i++)if(!u8[i])(i%2?z1++:z0++);if(z1>n/5)enc='utf-16le';else if(z0>n/5)enc='utf-16be'}
  let t;
  try{t=new TextDecoder(enc,{fatal:enc==='utf-8'}).decode(u8.subarray(off))}catch(e){t=new TextDecoder('windows-1252').decode(u8)}
  return t.replace(/^\uFEFF/,'').replace(/\u0000/g,'');
}
async function readFile(file){
  if(/\.(xlsx|xls)$/i.test(file.name)){
    const X=await loadXLSX();const wb=X.read(await file.arrayBuffer(),{type:'array'});
    const sh=wb.Sheets['Transactions']||wb.Sheets[wb.SheetNames[0]];
    return X.utils.sheet_to_json(sh,{header:1,raw:true,defval:''}).filter(r=>r.some(c=>c!==''&&c!=null));
  }
  return parseCSV(decodeBuf(new Uint8Array(await file.arrayBuffer())));
}
const iMsg=t=>{$('#iMsg').textContent=t||'';$('#iMsg').hidden=!t};
async function loadFile(file){
  if(!file)return;
  iMsg('Leggo «'+file.name+'»…');
  try{
    const rows=await readFile(file);
    if(rows.length<2){iMsg('Il file «'+file.name+'» sembra vuoto o non è un CSV/Excel.');return}
    $('#i1').hidden=true;$('#iBack').hidden=false;iMsg('');
    const hi=rows.slice(0,40).findIndex(r=>isSat(r));
    if(hi>=0){IMP={kind:'sat',rows:rows.slice(hi)};$('#iSat').hidden=false;satPreview()}
    else{const G=analyse(rows);G.sign=null;IMP={kind:'gen',G};
      const o=(sel,v,none)=>{sel.innerHTML=(none?'<option value="-1">— Automatica</option>':'')+G.H.map((h,i)=>`<option value="${i}">${esc(h)}</option>`).join('');sel.value=String(v)};
      o($('#mD'),G.dI);o($('#mA'),G.aI);o($('#mT'),G.tI);o($('#mC'),G.cI,true);$('#iGen').hidden=false;genPreview()}
    if(!IMP.ok?.length)iMsg(`Ho letto ${rows.length-1} righe ma non ho riconosciuto nessuna spesa nuova. Colonne trovate: ${(rows[hi>=0?hi:0]||[]).slice(0,8).map(x=>String(x).trim()).filter(Boolean).join(', ')}.`+(hi>=0?'':' Controlla le colonne qui sopra.'));
  }catch(e){console.error(e);$('#i1').hidden=false;$('#iBack').hidden=true;iMsg(e.message==='xlsx'?'Non riesco a caricare il lettore Excel: serve la connessione la prima volta.':'Non riesco a leggere questo file ('+(e.message||e)+').')}
}
function preview(ok){
  const ms=new Set(ok.map(i=>i.d.slice(0,7)));
  $('#iPv').innerHTML='<tr><th>Data</th><th>Descrizione</th><th>Categoria</th><th style="text-align:end">Importo</th></tr>'+ok.slice(0,8).map(i=>`<tr><td>${dShort(i.d)}</td><td>${esc(i.t.slice(0,28))}</td><td>${catI(i.c)[0]} ${esc(i.c)}</td><td class="n">${f2(i.a)}</td></tr>`).join('');
  $('#iPvW').hidden=!ok.length;$('#iGo').hidden=!ok.length;$('#iGo').textContent=`Importa ${ok.length} spese`;
  return ms;
}
function satPreview(){
  const r=satRows(IMP.rows,$('#sPers').checked);IMP.ok=r.ok;const ms=preview(r.ok);
  const ks=[...ms].sort();
  $('#sTot').textContent=r.ok.length?`${r.ok.length} spese · ${f0(sum(r.ok))}${ks.length?` · ${ks.length===1?mLabel(ks[0]):cap(MS[+ks[0].slice(5)-1])+' – '+MS[+ks[ks.length-1].slice(5)-1]+' '+ks[ks.length-1].slice(0,4)}`:''}`:'Nessuna spesa nuova';
  const ex=r.ex,li=[];
  if(ex.dup)li.push(`${ex.dup} già presenti`);
  if(ex.inc)li.push(`${ex.inc} entrate ignorate`);
  if(ex.int)li.push(`${ex.int} movimenti tra salvadanai, investimenti e benefit`);
  if(ex.pers)li.push(`${ex.pers} pagamenti a persone esclusi`);
  if(ex.canc)li.push(`${ex.canc} operazioni annullate`);
  const bp=r.ok.reduce((t,i)=>t+(i.bp||0),0);if(bp)li.push(`di cui ${f0(bp)} pagati con buoni pasto o benefit (inclusi nelle spese)`);
  $('#sEx').innerHTML=li.map(x=>`<li>${esc(x)}</li>`).join('');
}
function genPreview(){const r=genRows(IMP.G);IMP.ok=r.ok;preview(r.ok);
  $$('#gSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===IMP.G.sign));
  $('#gSum').textContent=r.ok.length?`${r.ok.length} spese · ${f0(sum(r.ok))}`+(r.dup?` · ${r.dup} già presenti`:'')+(r.skip?` · ${r.skip} righe saltate`:''):'Nessuna spesa riconosciuta: controlla colonne e segno.'}
$('#iBack').onclick=resetImp;
const safe=fn=>()=>{try{fn();if(IMP&&!IMP.ok?.length)iMsg('Nessuna spesa riconosciuta con queste impostazioni.');else iMsg('')}catch(e){console.error(e);iMsg('Errore nel leggere le righe ('+(e.message||e)+').')}};
$('#sPers').onchange=safe(satPreview);
['#mD','#mA','#mT','#mC'].forEach(s=>$(s).onchange=safe(genPreview));
$('#gSeg').onclick=e=>{const b=e.target.closest('[data-v]');if(b&&IMP?.G){IMP.G.sign=b.dataset.v;safe(genPreview)()}};
$('#iFile').onchange=e=>loadFile(e.target.files[0]);
const dz=$('#drop');dz.ondragover=e=>{e.preventDefault();dz.classList.add('ov')};dz.ondragleave=()=>dz.classList.remove('ov');
dz.ondrop=e=>{e.preventDefault();dz.classList.remove('ov');loadFile(e.dataTransfer.files[0])};
$('#iGo').onclick=()=>{const ok=IMP?.ok;if(!ok?.length)return;$('#iGo').disabled=true;addItems(ok);$('#iGo').disabled=false;$('#dImp').close();
  if(!months[view]?.length){const last=ok.map(i=>i.d).sort().pop().slice(0,7);if(last<=curM())view=last}render();setTab('tracker');
  const ids=new Set(ok.map(i=>i.id));
  toast(`${ok.length} spese importate`,'Annulla',()=>{const ks=new Set();for(const k in months){const n=months[k].length;months[k]=months[k].filter(i=>!ids.has(i.id));if(months[k].length!==n)ks.add(k)}ks.forEach(saveMonth);render()})};

/* ================= impostazioni ================= */
$('#sLock').onchange=()=>{settings={...settings,lockMin:+$('#sLock').value};saveSettings();bump()};
$('#sExpB').onclick=()=>{
  const all=Object.values(months).flat().sort((a,b)=>a.d.localeCompare(b.d));
  if(!all.length){toast('Non ci sono spese da esportare');return}
  const q=v=>/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
  const csv='﻿Data;Importo;Descrizione;Categoria;Note\n'+all.map(i=>[i.d.slice(8)+'/'+i.d.slice(5,7)+'/'+i.d.slice(0,4),i.a.toFixed(2).replace('.',','),q(i.t||''),q(i.c),q(i.n||'')].join(';')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='spese-'+today()+'.csv';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  toast(all.length+' spese esportate')};
$('#sFace').onclick=async()=>{if(passkeyId()){setPasskey(null);renderSet();toast('Face ID disattivato su questo dispositivo');return}
  try{setPasskey(await regPasskey());renderSet();toast('Face ID attivo su questo dispositivo')}catch(e){toast(FACE_NO)}};
$('#sPin').onclick=()=>{L.change=true;unlocked=false;$('#app').hidden=true;L.el.hidden=false;lockUI('Cambia PIN','Inserisci il PIN attuale','old')};
$('#sOut').onclick=()=>confirmBox('Uscire?','Dovrai rifare il login con email e password.','Esci',()=>signOut(auth));
$('#sWipe').onclick=()=>confirmBox('Eliminare tutte le spese?','Tutti i mesi verranno cancellati. Budget e PIN restano. Non si può annullare.','Elimina tutto',()=>{Object.keys(months).forEach(k=>{months[k]=[];saveMonth(k)});render();toast('Spese eliminate')});
function confirmBox(t,p,b,fn){$('#okT').textContent=t;$('#okP').textContent=p;$('#okGo').textContent=b;$('#okGo').onclick=()=>{$('#dOk').close();fn()};open('#dOk')}

/* ================= toast ================= */
let tT=0;
function toast(m,act,fn){$('#tMsg').textContent=m;const b=$('#tAct');b.hidden=!act;if(act){b.textContent=act;b.onclick=()=>{fn();$('#toast').hidden=true}}$('#toast').hidden=false;clearTimeout(tT);tT=setTimeout(()=>$('#toast').hidden=true,act?7000:3000)}

/* ================= blocco: PIN e Face ID ================= */
const PK='spese.passkey';
const passkeyId=()=>{try{return localStorage.getItem(PK)}catch(e){return null}};
const setPasskey=v=>{try{v?localStorage.setItem(PK,v):localStorage.removeItem(PK)}catch(e){}};
const FACE_NO='Face ID non è disponibile su questo dispositivo o browser. Il PIN resta attivo.';
const L={el:$('#lock'),pin:'',mode:'',first:'',fails:0,until:0};
function lockUI(t,s,mode){
  $('#lkT').textContent=t;$('#lkS').textContent=s;L.mode=mode;L.pin='';
  $('#lkPin').hidden=!['unlock','set1','set2','old'].includes(mode);
  $('#lkBud').hidden=mode!=='budget';$('#lkLog').hidden=mode!=='login';
  $('#lkFaceGo').hidden=!(mode==='unlock'&&passkeyId());
  $('#lkNext').hidden=mode!=='set1';$('#lkM').textContent='';dots();padUI();
}
function dots(err){
  const n=L.mode==='unlock'||L.mode==='old'?(settings?.pin?.len||4):L.mode==='set2'?L.first.length:Math.max(4,L.pin.length);
  $('#dots').innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<L.pin.length?'on':''}"></i>`).join('');
  $('#dots').classList.toggle('err',!!err);$('#lkNext').disabled=L.pin.length<4;
}
function padUI(){$('#pad').innerHTML=['1','2','3','4','5','6','7','8','9','','0','del'].map(x=>x==='del'?'<button class="k2" data-k="del" aria-label="Cancella">Cancella</button>':x?`<button data-k="${x}">${x}</button>`:'<span></span>').join('')}
async function hashPin(pin,salt){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return b64e(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:b64d(salt),iterations:150000,hash:'SHA-256'},key,256)))}
async function makePin(pin){const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));return{salt,hash:await hashPin(pin,salt),len:pin.length}}
function keyIn(k){
  if(L.el.hidden||$('#lkPin').hidden)return;
  if(k==='del'){L.pin=L.pin.slice(0,-1);return dots()}
  if(!/^\d$/.test(k)||L.pin.length>=6)return;
  L.pin+=k;dots();
  if((L.mode==='unlock'||L.mode==='old')&&L.pin.length===settings?.pin?.len)checkPin();
  if(L.mode==='set2'&&L.pin.length===L.first.length)confirmPin();
}
async function checkPin(){
  if(Date.now()<L.until){L.pin='';dots(true);$('#lkM').textContent='Troppi tentativi. Riprova tra qualche secondo.';return}
  const ok=(await hashPin(L.pin,settings.pin.salt))===settings.pin.hash;
  if(ok){L.fails=0;if(L.mode==='old'){L.first='';lockUI('Nuovo PIN','Scegli un PIN di 4–6 cifre','set1')}else unlock();return}
  L.fails++;if(L.fails>=5){L.until=Date.now()+30000;L.fails=0}
  L.pin='';dots(true);$('#lkM').textContent='PIN errato';
}
function confirmPin(){
  if(L.pin!==L.first){L.first='';lockUI(L.change?'Nuovo PIN':'Crea il tuo PIN','I due PIN non coincidono. Riprova.','set1');return}
  makePin(L.pin).then(p=>{
    if(L.change){settings={...settings,pin:p};saveSettings();L.change=false;toast('PIN aggiornato');unlock()}
    else{L.newPin=p;lockUI('Budget mensile','Quanto vuoi spendere al massimo ogni mese? Puoi cambiarlo quando vuoi.','budget');setTimeout(()=>$('#budIn').focus(),50)}
  });
}
async function regPasskey(){
  if(!window.PublicKeyCredential||!navigator.credentials)throw new Error('x');
  const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Spese'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'spese',displayName:'Spese'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000}});
  return b64e(new Uint8Array(c.rawId));
}
async function faceUnlock(auto){
  const id=passkeyId();if(!id)return;
  try{const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:b64d(id),transports:['internal']}],userVerification:'required',timeout:60000}});
    if(a&&L.mode==='unlock')unlock()}
  catch(e){if(!auto)$('#lkM').textContent='Face ID non riuscito: usa il PIN.'}
}
$('#lkFaceGo').onclick=()=>faceUnlock(false);
function unlock(){unlocked=true;L.el.hidden=true;$('#app').hidden=false;render();bump()}
function lock(){unlocked=false;$('#app').hidden=true;$$('dialog[open]').forEach(d=>d.close());L.el.hidden=false;L.fails=0;
  lockUI('Spese',passkeyId()?'Usa Face ID o inserisci il PIN':'Inserisci il PIN','unlock');if(passkeyId())faceUnlock(true)}
let hidAt=0,idleT=0;
const lockMin=()=>settings?.lockMin??5;
function bump(){clearTimeout(idleT);const m=lockMin();if(m&&unlocked)idleT=setTimeout(lock,Math.max(m,5)*120000)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidAt=Date.now();else if(unlocked&&lockMin()&&Date.now()-hidAt>lockMin()*60000)lock()});
['pointerdown','keydown'].forEach(e=>document.addEventListener(e,bump,{passive:true}));
$('#pad').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)keyIn(b.dataset.k)});
document.addEventListener('keydown',e=>{if(L.el.hidden||$('#lkPin').hidden)return;if(/^\d$/.test(e.key))keyIn(e.key);else if(e.key==='Backspace')keyIn('del');else if(e.key==='Enter'&&L.mode==='set1')$('#lkNext').click()});
$('#lkNext').onclick=()=>{if(L.pin.length<4)return;L.first=L.pin;lockUI(L.change?'Conferma il nuovo PIN':'Conferma il PIN','Inseriscilo di nuovo','set2')};
$('#lkFace').onclick=async()=>{try{setPasskey(await regPasskey());$('#lkFace').textContent='Face ID attivo';$('#lkFace').disabled=true}catch(e){$('#lkM').textContent=FACE_NO}};
$('#lkBud').onsubmit=e=>{e.preventDefault();const b=num($('#budIn').value);if(!(b>0)){$('#lkM').textContent='Scrivi un importo valido';return}
  settings={pin:L.newPin,budget:b,lockMin:5,budgets:{}};saveSettings();unlock()};

/* ================= login ================= */
$('#lkLog').onsubmit=async e=>{e.preventDefault();$('#lkM').textContent='Accesso…';
  try{await signInWithEmailAndPassword(auth,$('#lgMail').value.trim(),$('#lgPw').value);$('#lgPw').value=''}
  catch(err){const c=err.code||'';$('#lkM').textContent=/invalid|wrong|user-not-found/.test(c)?'Email o password non corretti.':c==='auth/too-many-requests'?'Troppi tentativi: riprova tra poco.':c==='auth/network-request-failed'?'Nessuna connessione.':c==='auth/unauthorized-domain'?'Dominio non autorizzato: aggiungilo in Firebase → Authentication → Impostazioni.':'Accesso non riuscito ('+(c||'errore')+').'}};
$('#lgReset').onclick=async()=>{const m=$('#lgMail').value.trim();if(!m){$('#lkM').textContent='Scrivi prima la tua email.';return}
  try{await sendPasswordResetEmail(auth,m);$('#lkM').textContent='Ti ho mandato un’email per reimpostare la password.'}catch(e){$('#lkM').textContent='Non riesco a inviare l’email.'}};

/* ================= avvio ================= */
function stop(){unsubs.forEach(u=>u());unsubs=[];months={};settings=null;ready=false;uid=null;unlocked=false;$('#app').hidden=true;L.el.hidden=false}
function start(u){
  uid=u.uid;let gotS=false,gotM=false,serverS=false;
  const loadT=setTimeout(()=>{if(!ready)$('#lkS').textContent='I dati non rispondono ancora. Controlla la connessione.'},10000);
  const err=e=>{clearTimeout(loadT);console.error(e);$('#lkS').textContent=e.code==='permission-denied'?'Accesso negato dal database: controlla le regole di Firestore.':'Non riesco a leggere i dati ('+(e.code||'errore')+').'};
  const go=()=>{
    if(ready||!gotS||!gotM)return;
    if(!settings?.pin&&!serverS)return; // il PIN si crea solo dopo una risposta del server
    ready=true;clearTimeout(loadT);
    if(!settings?.pin)lockUI('Crea il tuo PIN','Scegli un PIN di 4–6 cifre: lo userai per aprire l’app su questo telefono.','set1');
    else lock();
  };
  unsubs.push(onSnapshot(doc(fs,'users',uid,'meta','settings'),{includeMetadataChanges:true},snap=>{gotS=true;if(!snap.metadata.fromCache)serverS=true;if(snap.exists())settings={...snap.data()};go();render()},err));
  unsubs.push(onSnapshot(collection(fs,'users',uid,'months'),snap=>{const nm={};snap.docs.forEach(d=>{const it=d.data().items;nm[d.id]=Array.isArray(it)?it.map(x=>({...x})):[]});months=nm;gotM=true;go();render()},err));
}
if(!firebaseConfig||!firebaseConfig.apiKey||/INSERISCI/.test(firebaseConfig.apiKey)){
  lockUI('Spese','Manca la configurazione di Firebase: compila firebase-config.js (vedi README).','none');
}else{
  fbApp=initializeApp(firebaseConfig);auth=getAuth(fbApp);
  fs=initializeFirestore(fbApp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()}),ignoreUndefinedProperties:true});
  onAuthStateChanged(auth,u=>{stop();if(u){lockUI('Spese','Caricamento…','none');start(u)}else lockUI('Accedi','Entra con l’account che hai creato su Firebase.','login')});
}
