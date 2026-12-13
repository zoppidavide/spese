
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,deleteDoc} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F2=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',useGrouping:'always'}),F0=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0,minimumFractionDigits:0,useGrouping:'always'});
const f2=v=>F2.format(v),f0=v=>F0.format(Math.round(v));
const pct=v=>Math.round(v*100)+'%';
const MN=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const MS=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const CATS=['Spesa','Ristoranti','Trasporti','Casa','Bollette','Abbonamenti','Shopping','Salute','Svago','Viaggi','Regali','Altro'];
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const dim=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()};
const addM=(k,n)=>{let[y,m]=k.split('-').map(Number);m+=n;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return y+'-'+pad(m)};
const mName=k=>{const[y,m]=k.split('-').map(Number);return MN[m-1]+(y!==new Date().getFullYear()?' '+y:'')};
const dShort=s=>+s.slice(8)+' '+MS[+s.slice(5,7)-1];
const sum=a=>a.reduce((s,i)=>s+i.a,0);
const uidGen=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const b64e=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64d=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const num=s=>{s=String(s).trim().replace(/[€\s]/g,'');if(!s)return NaN;if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return parseFloat(s)};

let fbApp=null,auth=null,fs=null,uid=null,unsubs=[],settings=null,months={},ready=false,unlocked=false,view=today().slice(0,7);
let fil={q:'',cat:null},showAll=false,S=null;

/* ---------- store ---------- */
const fail=e=>{console.error(e);toast(e&&e.code==='permission-denied'?'Accesso negato: controlla le regole di Firestore.':'Salvataggio non riuscito. Riprova.')};
// Firestore applica subito le scritture in locale (anche offline) e le invia appena c'è rete.
function saveMonth(k){const it=months[k],ref=doc(fs,'users',uid,'months',k);(it&&it.length?setDoc(ref,{items:it}):deleteDoc(ref)).catch(fail)}
function saveSettings(){setDoc(doc(fs,'users',uid,'meta','settings'),{...settings}).catch(fail)}
function addItems(list){
  const ks=new Set();
  for(const it of list){const k=it.d.slice(0,7);(months[k]=months[k]||[]).push(it);ks.add(k)}
  ks.forEach(saveMonth);render();
}
function removeItem(id){
  for(const k in months){const i=months[k].findIndex(x=>x.id===id);if(i>-1){const[it]=months[k].splice(i,1);saveMonth(k);return it}}
}
function findItem(id){for(const k in months){const it=months[k].find(x=>x.id===id);if(it)return it}}

/* ---------- lock ---------- */
const PK='spese.passkey';
const passkeyId=()=>{try{return localStorage.getItem(PK)}catch(e){return null}};
const setPasskey=v=>{try{v?localStorage.setItem(PK,v):localStorage.removeItem(PK)}catch(e){}};
const L={el:$('#lock'),pin:'',mode:'',first:'',fails:0,until:0};
function lockUI(t,s,mode){
  $('#lkT').textContent=t;$('#lkS').textContent=s;L.mode=mode;L.pin='';
  $('#lkPin').hidden=!['unlock','set1','set2','old'].includes(mode);
  $('#lkBud').hidden=mode!=='budget';
  $('#lkLog').hidden=mode!=='login';
  $('#lkFaceGo').hidden=!(mode==='unlock'&&passkeyId());
  $('#lkNext').hidden=!(mode==='set1');
  $('#lkM').textContent='';dots();padUI();
}
function dots(err){
  const n=L.mode==='unlock'||L.mode==='old'?(settings?.pin?.len||4):L.mode==='set2'?L.first.length:Math.max(4,L.pin.length);
  $('#dots').innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<L.pin.length?'on':''}"></i>`).join('');
  $('#dots').classList.toggle('err',!!err);
  $('#lkNext').disabled=L.pin.length<4;
}
function padUI(){
  const face=false;
  const k=['1','2','3','4','5','6','7','8','9',face?'face':'','0','del'];
  $('#pad').innerHTML=k.map(x=>x==='face'?'<button class="k2" data-k="face">Face ID</button>':x==='del'?'<button class="k2" data-k="del" aria-label="Cancella">Cancella</button>':x?`<button data-k="${x}">${x}</button>`:'<span></span>').join('');
}
async function hashPin(pin,salt){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:b64d(salt),iterations:150000,hash:'SHA-256'},key,256);
  return b64e(new Uint8Array(bits));
}
async function makePin(pin){const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));return{salt,hash:await hashPin(pin,salt),len:pin.length}}
function keyIn(k){
  if(L.el.hidden||$('#lkPin').hidden)return;
  if(k==='face')return faceUnlock();
  if(k==='del'){L.pin=L.pin.slice(0,-1);return dots()}
  if(!/^\d$/.test(k)||L.pin.length>=6)return;
  L.pin+=k;dots();
  const need=settings?.pin?.len;
  if((L.mode==='unlock'||L.mode==='old')&&L.pin.length===need)checkPin();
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
  try{
    const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:b64d(id),transports:['internal']}],userVerification:'required',timeout:60000}});
    if(a&&L.mode==='unlock')unlock();
  }catch(e){if(!auto)$('#lkM').textContent='Face ID non riuscito: usa il PIN.'}
}
const FACE_NO='Face ID non è disponibile su questo dispositivo o browser. Il PIN resta attivo.';
$('#lkFaceGo').onclick=()=>faceUnlock(false);
function unlock(){unlocked=true;L.el.hidden=true;$('#app').hidden=false;render();bump()}
function lock(){unlocked=false;$('#app').hidden=true;document.querySelectorAll('dialog[open]').forEach(d=>d.close());L.el.hidden=false;L.fails=0;lockUI('Spese',passkeyId()?'Usa Face ID o inserisci il PIN':'Inserisci il PIN','unlock');if(passkeyId())faceUnlock(true)}
let hidAt=0,idleT=0;
const lockMin=()=>settings?.lockMin??5;
function bump(){clearTimeout(idleT);const m=lockMin();if(m&&unlocked)idleT=setTimeout(lock,Math.max(m,5)*60000*2)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidAt=Date.now();else if(unlocked&&lockMin()&&Date.now()-hidAt>lockMin()*60000)lock()});
['pointerdown','keydown'].forEach(e=>document.addEventListener(e,bump,{passive:true}));
$('#pad').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)keyIn(b.dataset.k)});
document.addEventListener('keydown',e=>{if(L.el.hidden||$('#lkPin').hidden)return;if(/^\d$/.test(e.key))keyIn(e.key);else if(e.key==='Backspace')keyIn('del');else if(e.key==='Enter'&&L.mode==='set1')$('#lkNext').click()});
$('#lkNext').onclick=()=>{if(L.pin.length<4)return;L.first=L.pin;lockUI(L.change?'Conferma il nuovo PIN':'Conferma il PIN','Inseriscilo di nuovo','set2')};
$('#lkFace').onclick=async()=>{try{setPasskey(await regPasskey());$('#lkFace').textContent='Face ID attivo';$('#lkFace').disabled=true}catch(e){$('#lkM').textContent=FACE_NO}};
$('#lkBud').onsubmit=e=>{e.preventDefault();const b=num($('#budIn').value);if(!(b>0)){$('#lkM').textContent='Scrivi un importo valido';return}
  settings={pin:L.newPin,budget:b,lockMin:5};saveSettings();unlock()};

/* ---------- stats ---------- */
function stats(k){
  const items=months[k]||[],days=dim(k),t=today(),tk=t.slice(0,7);
  const cur=k===tk,fut=k>tk,day=cur?+t.slice(8):fut?0:days;
  const B=settings?.budget||0,total=sum(items);
  const prev=Object.keys(months).filter(x=>x<k&&months[x].length).sort().slice(-6);
  const upTo=(x,d)=>months[x].reduce((s,i)=>+i.d.slice(8)<=d?s+i.a:s,0);
  const avg=prev.length?prev.reduce((s,x)=>s+sum(months[x]),0)/prev.length:null;
  const cum=[0],avgCum=prev.length?[0]:null;const daily=new Array(days+1).fill(0);
  items.forEach(i=>daily[+i.d.slice(8)]+=i.a);
  for(let d=1;d<=days;d++){cum[d]=cum[d-1]+daily[d];if(avgCum)avgCum[d]=prev.reduce((s,x)=>s+upTo(x,d),0)/prev.length}
  const totalTo=cur?cum[day]:total;
  const avgTo=avgCum?(cur?avgCum[day]:avg):null;
  const pace=B*day/days,left=days-day+(cur?1:0);
  const cats={};items.forEach(i=>{cats[i.c]=(cats[i.c]||0)+i.a});
  const pc={};prev.forEach(x=>months[x].forEach(i=>{if(!cur||+i.d.slice(8)<=day)pc[i.c]=(pc[i.c]||0)+i.a}));
  for(const c in pc)pc[c]/=prev.length;
  return{k,items,days,cur,fut,day,B,total,totalTo,prev,avg,avgTo,cum,avgCum,pace,left,cats,pc};
}
function status(s){
  const nm=mName(s.k);let tone='ok',h,p='';
  const avgLine=()=>{if(s.avgTo==null||!s.avgTo)return'';const d=(s.totalTo-s.avgTo)/s.avgTo;const n=s.prev.length;
    const wC=n===1?'il mese prima':`la media degli ultimi ${n} mesi`,wA=n===1?'al mese prima':`alla media degli ultimi ${n} mesi`;
    if(Math.abs(d)<.05)return` Sei in linea con ${wC}${s.cur?' allo stesso giorno':''}.`;
    return` Rispetto ${wA}${s.cur?' allo stesso giorno':''} sei ${d>0?'sopra':'sotto'} del ${pct(Math.abs(d))}.`};
  if(s.fut)return{tone:'info',h:'Mese non ancora iniziato',p:`Puoi già registrare spese previste per ${nm}.`};
  if(s.cur){
    if(!s.items.length){h='Ancora nessuna spesa';p=s.B?`Hai ${f0(s.B)} per ${s.left} giorni: circa ${f0(s.B/s.left)} al giorno.`:'Aggiungi la prima spesa per iniziare.';return{tone,h,p}}
    if(s.B){
      const rem=s.B-s.total,proj=s.day>=4?s.total/s.day*s.days:null;
      if(rem<0){tone='bad';h=`Budget superato di ${f0(-rem)}`;p=`Mancano ${s.left} giorni alla fine del mese: da qui in poi conviene limitarsi all'essenziale.`}
      else if(s.total>s.pace*1.08){tone='warn';h='Stai spendendo un po’ di corsa';p=`Sei ${f0(s.total-s.pace)} sopra il ritmo del budget.${proj?` A questo passo chiuderesti intorno a ${f0(proj)}.`:''} Per restare nei ${f0(s.B)}: circa ${f0(rem/s.left)} al giorno.`}
      else if(s.total>s.pace*.92){h='In linea con il budget';p=`Ti restano ${f0(rem)}, circa ${f0(rem/s.left)} al giorno per ${s.left} giorni.`}
      else{h='Stai andando bene';p=`Sei ${f0(s.pace-s.total)} sotto il ritmo del budget. Ti restano ${f0(rem)}: circa ${f0(rem/s.left)} al giorno per ${s.left} giorni.`}
    }else{h=`Finora ${f0(s.total)}`;p='Imposta un budget per sapere se sei in linea.'}
    return{tone,h,p:p+avgLine()};
  }
  if(!s.items.length)return{tone:'info',h:`Nessuna spesa a ${nm}`,p:'Carica un CSV per riempire i mesi passati: serviranno per la media.'};
  if(s.B){const d=s.B-s.total;if(d>=0){h=`A ${nm} sei rimasto nel budget`;p=`Hai speso ${f0(s.total)}, ${f0(d)} in meno del previsto (${pct(s.total/s.B)} del budget).`}else{tone='bad';h=`A ${nm} hai sforato di ${f0(-d)}`;p=`Hai speso ${f0(s.total)}, il ${pct(-d/s.B)} oltre il budget di ${f0(s.B)}.`}}
  else{h=`A ${nm} hai speso ${f0(s.total)}`}
  return{tone,h,p:p+avgLine()};
}

/* ---------- render ---------- */
function render(){
  if(!unlocked)return;
  S=stats(view);const s=S,nm=mName(view);
  $('#mLbl').textContent=nm;
  $('#nextM').disabled=view>=addM(today().slice(0,7),1);
  $('#roK').textContent=s.cur?`${nm[0].toUpperCase()+nm.slice(1)} · giorno ${s.day} di ${s.days}`:nm[0].toUpperCase()+nm.slice(1);
  $('#roBig').textContent=f0(s.total);
  $('#roOf').textContent=s.B?`di ${f0(s.B)} di budget · ${s.items.length} ${s.items.length===1?'spesa':'spese'}`:`${s.items.length} ${s.items.length===1?'spesa':'spese'}`;
  const st=status(s);$('#roSt').className='st '+st.tone;$('#roSt h2').textContent=st.h;$('#roSt p').textContent=st.p;
  strips(s);drawChart();cats(s);insights(s);rows(s);
}
function strip(label,val,fill,mark,note,over,grey){
  const w=Math.max(0,Math.min(100,fill*100));
  return `<div class="sp"><div class="h"><span>${esc(label)}</span><span class="v">${esc(val)}</span></div><div class="tr"><div class="f${over?' over':''}" style="width:${w}%"></div>${mark!=null?`<div class="m${grey?' g':''}" style="left:calc(${Math.min(100,mark*100)}% - 1px)"></div>`:''}</div>${note?`<div class="n">${esc(note)}</div>`:''}</div>`;
}
function strips(s){
  const h=[];
  if(s.B)h.push(strip('Budget',`${pct(s.total/s.B)} usato`,s.total/s.B,s.cur?s.pace/s.B:null,s.cur?`Il segno rosso è dove dovresti essere oggi: ${f0(s.pace)}`:`${f0(s.total)} su ${f0(s.B)}`,s.total>s.B));
  else h.push(`<div class="sp"><div class="h"><span>Budget</span><span class="v">non impostato</span></div><button class="btn2" id="setBud2">Imposta il budget</button></div>`);
  if(s.avgTo!=null){const ref=Math.max(s.totalTo,s.avgTo)||1,d=s.avgTo?(s.totalTo-s.avgTo)/s.avgTo:0;
    h.push(strip(s.cur?'Rispetto alla media, a oggi':'Rispetto alla media',`${d>=0?'+':'−'}${pct(Math.abs(d))}`,s.totalTo/ref,s.avgTo/ref,`Media di ${s.prev.length} ${s.prev.length===1?'mese':'mesi'} ${s.cur?'allo stesso giorno':''}: ${f0(s.avgTo)} · tu ${f0(s.totalTo)}`,d>.1,true))}
  else h.push(`<div class="sp"><div class="h"><span>Rispetto alla media</span><span class="v">—</span></div><div class="n">Servono i mesi precedenti: carica un CSV dell'estratto conto.</div></div>`);
  if(s.cur){const rem=s.B-s.total;h.push(strip('Giorni del mese',`${s.left} rimasti, oggi incluso`,s.day/s.days,null,s.B?(rem>0?`Puoi spendere circa ${f0(rem/s.left)} al giorno`:'Budget già esaurito'):''))}
  const pk=addM(view,-1);if(months[pk]?.length){const t=sum(months[pk]);
    h.push(strip(`Mese prima (${mName(pk)})`,f0(t),s.B?t/Math.max(t,s.B):1,s.B?s.B/Math.max(t,s.B):null,s.B?(t<=s.B?`${f0(s.B-t)} sotto il budget`:`${f0(t-s.B)} sopra il budget`):'',s.B&&t>s.B))}
  $('#strips').innerHTML=h.join('');
  const b=$('#setBud2');if(b)b.onclick=openSet;
}
function cats(s){
  const all=new Set([...Object.keys(s.cats),...Object.keys(s.pc)]);
  const list=[...all].map(c=>({c,v:s.cats[c]||0,a:s.pc[c]})).filter(x=>x.v>0||x.a>5).sort((a,b)=>b.v-a.v||(b.a||0)-(a.a||0));
  const max=Math.max(1,...list.map(x=>Math.max(x.v,x.a||0)));
  $('#catS').textContent=list.length&&s.prev.length?(s.cur?'Il segno grigio è la media a oggi':'Il segno grigio è la media'):'';
  $('#cats').innerHTML=list.length?list.map(x=>{
    let dl=s.total?`${pct(x.v/s.total)} del mese`:'';
    if(x.a){const d=x.v-x.a;dl+=Math.abs(d)<Math.max(5,x.a*.1)?' · in linea con il solito':` · ${d>0?'+':'−'}${f0(Math.abs(d))} rispetto al solito`}
    const hot=x.a&&x.v-x.a>Math.max(15,x.a*.2);
    return `<button class="cr${fil.cat===x.c?' sel':''}" data-c="${esc(x.c)}"><span class="nm">${esc(x.c)}</span><span class="am">${f0(x.v)}</span><div class="tr"><div class="f${hot?' over':''}" style="width:${x.v/max*100}%"></div>${x.a?`<div class="m g" style="left:calc(${x.a/max*100}% - 1px)"></div>`:''}</div><span class="dl${hot?' red':''}">${esc(dl)}</span></button>`}).join(''):'<p class="mu" style="margin:0">Nessuna spesa in questo mese.</p>';
}
function insights(s){
  const out=[];
  if(!s.items.length){$('#ins').innerHTML='<div class="in"><b>Ancora niente da dire</b><p>Quando ci saranno spese in questo mese troverai qui le categorie che salgono, quelle dove risparmi e la spesa più grande.</p></div>';return}
  const d=Object.keys({...s.cats,...s.pc}).map(c=>({c,v:s.cats[c]||0,a:s.pc[c]||0,d:(s.cats[c]||0)-(s.pc[c]||0)}));
  const up=d.filter(x=>x.a&&x.d>Math.max(15,x.a*.2)).sort((a,b)=>b.d-a.d)[0];
  if(up)out.push([`${up.c} sale`,`${f0(up.v)} ${s.cur?'finora':'nel mese'}, ${f0(up.d)} più del solito (${f0(up.a)}${s.cur?' a questo punto del mese':''}).`]);
  const dn=d.filter(x=>x.a&&-x.d>Math.max(15,x.a*.2)).sort((a,b)=>a.d-b.d)[0];
  if(dn)out.push([`Su ${dn.c} stai risparmiando`,`${f0(-dn.d)} in meno della media: ${f0(dn.v)} contro ${f0(dn.a)}.`]);
  const top=d.sort((a,b)=>b.v-a.v)[0];
  if(top&&top.v)out.push([`${top.c} è la voce principale`,`${pct(top.v/s.total)} di quanto hai speso ${s.cur?'questo mese':'a '+mName(s.k)}.`]);
  const big=[...s.items].sort((a,b)=>b.a-a.a)[0];
  if(big)out.push(['La spesa più grande',`${big.t||big.c}, ${f2(big.a)} il ${dShort(big.d)}.`]);
  const small=s.items.filter(i=>i.a<10);
  if(small.length>=8)out.push([`${small.length} piccole spese sotto i 10 €`,`Insieme fanno ${f0(sum(small))}.`]);
  const nw=d.filter(x=>x.v&&!x.a&&s.prev.length).sort((a,b)=>b.v-a.v)[0];
  if(nw&&out.length<5)out.push([`${nw.c}: nuova questo mese`,`${f0(nw.v)} su una categoria che nei mesi precedenti non c'era.`]);
  $('#ins').innerHTML=out.slice(0,5).map(([b,p])=>`<div class="in"><b>${esc(b)}</b><p>${esc(p)}</p></div>`).join('');
}
function rows(s){
  const q=fil.q.trim().toLowerCase();
  let list=[...s.items].filter(i=>(!fil.cat||i.c===fil.cat)&&(!q||(i.t||'').toLowerCase().includes(q)||i.c.toLowerCase().includes(q)));
  list.sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0));
  const n=list.length,shown=showAll?list:list.slice(0,30);
  $('#fChip').innerHTML=fil.cat?`<span class="chip">${esc(fil.cat)}<button id="clrCat" aria-label="Togli filtro">✕</button></span>`:'';
  const c=$('#clrCat');if(c)c.onclick=()=>{fil.cat=null;render()};
  $('#rows').innerHTML=n?shown.map(i=>`<button class="rw" data-id="${esc(i.id)}"><span class="dt">${dShort(i.d)}</span><span class="ds">${esc(i.t||i.c)}<small>${esc(i.c)}</small></span><span class="am">${f2(i.a)}</span></button>`).join('')
    :`<div class="empty"><h3>${s.items.length?'Nessun risultato':'Nessuna spesa a '+esc(mName(view))}</h3><p class="mu">${s.items.length?'Prova un’altra ricerca.':'Aggiungine una a mano o carica il CSV della banca.'}</p></div>`;
  $('#moreB').hidden=showAll||n<=30;$('#moreB').textContent=`Mostra tutti (${n})`;
}

/* ---------- chart ---------- */
const svgNS='http://www.w3.org/2000/svg';
function drawChart(){
  const svg=$('#chart'),s=S;if(!s||!unlocked)return;
  const W=svg.clientWidth||640,H=Math.round(Math.max(220,Math.min(340,W*.42)));
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.style.height=H+'px';
  const pl=W<480?40:52,pr=W<480?58:84,pt=14,pb=28,D=s.days;
  const endU=s.cur?s.day:s.fut?0:D;
  const maxY=Math.max(s.B,s.cum[D],s.avgCum?s.avgCum[D]:0,50)*1.08;
  const x=d=>pl+(d-1)/(D-1)*(W-pl-pr),y=v=>pt+(1-v/maxY)*(H-pt-pb);
  let g='';
  const step=[50,100,200,250,500,1000,2000,2500,5000].find(v=>maxY/v<=5)||10000;
  for(let v=0;v<=maxY;v+=step)g+=`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--ln)" stroke-width="1"/><text x="${pl-8}" y="${y(v)+4}" text-anchor="end">${v>=1000?(v/1000).toLocaleString('it-IT')+'k':v}</text>`;
  [1,8,15,22,D].forEach(d=>g+=`<text x="${x(d)}" y="${H-8}" text-anchor="middle">${d}</text>`);
  const labs=[];
  if(s.B){g+=`<line x1="${x(1)}" y1="${y(s.B/D)}" x2="${x(D)}" y2="${y(s.B)}" stroke="var(--red)" stroke-width="2" stroke-dasharray="6 5"/>`;labs.push({y:y(s.B),t:'Budget',c:'var(--red)'})}
  if(s.avgCum){g+=`<polyline fill="none" stroke="var(--mu)" stroke-width="2" points="${s.avgCum.slice(1).map((v,i)=>x(i+1)+','+y(v)).join(' ')}"/>`;labs.push({y:y(s.avgCum[D]),t:'Media',c:'var(--mu)'})}
  if(endU>=1){
    const pts=[];for(let d=1;d<=endU;d++){pts.push(x(d)+','+y(s.cum[d-1]));pts.push(x(d)+','+y(s.cum[d]))}
    const over=s.B&&s.cum[endU]>s.B*endU/D*1.08;
    g+=`<polyline fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round" points="${pts.join(' ')}"/><circle cx="${x(endU)}" cy="${y(s.cum[endU])}" r="6" fill="${over?'var(--red)':'var(--ink)'}" stroke="var(--pn)" stroke-width="2"/>`;
    if(s.cur)g+=`<line x1="${x(endU)}" x2="${x(endU)}" y1="${pt}" y2="${H-pb}" stroke="var(--ink)" stroke-opacity=".25"/>`;
    labs.push({y:y(s.cum[endU]),t:s.cur?'Oggi':'Tu',c:'var(--ink)',x:x(endU)+10,anchor:endU<D-3});
  }
  const ends=labs.filter(l=>!l.anchor).sort((a,b)=>a.y-b.y);
  for(let i=1;i<ends.length;i++)if(ends[i].y-ends[i-1].y<16)ends[i].y=ends[i-1].y+16;
  labs.forEach(l=>g+=`<text class="lb" x="${l.anchor?l.x:W-pr+8}" y="${l.y+(l.anchor?-8:4)}" style="fill:${l.c}">${l.t}</text>`);
  g+=`<rect id="hov" x="${pl}" y="0" width="${W-pl-pr}" height="${H}" fill="transparent"/>`;
  svg.innerHTML=g;
  $('#chS').textContent=s.prev.length?`Media su ${s.prev.length} ${s.prev.length===1?'mese':'mesi'} precedenti`:'';
  const tip=$('#tip');
  const move=e=>{const r=svg.getBoundingClientRect();const px=e.clientX-r.left;let d=Math.round((px-pl)/(W-pl-pr)*(D-1))+1;d=Math.max(1,Math.min(D,d));
    const parts=[`${d} ${MS[+view.slice(5)-1]}`];if(d<=endU)parts.push('Tu '+f0(s.cum[d]));if(s.B)parts.push('Ritmo '+f0(s.B*d/D));if(s.avgCum)parts.push('Media '+f0(s.avgCum[d]));
    tip.textContent=parts.join(' · ');tip.hidden=false;const tw=tip.offsetWidth;tip.style.left=Math.max(tw/2,Math.min(r.width-tw/2,x(d)))+'px';tip.style.top=(Math.min(y(d<=endU?s.cum[d]:s.B*d/D||0),H-40))-8+'px'};
  svg.onpointermove=move;svg.onpointerdown=move;svg.onpointerleave=()=>tip.hidden=true;
}
const chartRO=new ResizeObserver(()=>drawChart());chartRO.observe($('#cw'));

/* ---------- categorise ---------- */
const RULES=[
 ['Abbonamenti',/netflix|spotify|disney\s?\+|prime video|amazon prime|apple\.com|icloud|google (one|storage)|youtube|dazn|now tv|\bsky\b|palestra|\bgym\b|openai|chatgpt|anthropic|claude\.ai|adobe|figma|notion|audible/],
 ['Bollette',/\benel\b|\ba2a\b|\bhera\b|\biren\b|edison|plenitude|acea|sorgenia|\btim\b|vodafone|windtre|\bwind\b|iliad|fastweb|ho\.? ?mobile|very mobile|bolletta|octopus/],
 ['Spesa',/esselunga|\bcoop\b|conad|carrefour|\blidl\b|eurospin|\bpam\b|iper|supermerc|bennet|\baldi\b|penny|naturasi|\bunes\b|tigros|despar|\bcrai\b|il gigante|famila|md discount|todis|\bsigma\b|carrefour express|u2 supermercato/],
 ['Ristoranti',/ristor|pizz|trattor|osteria|sushi|\bbar\b|caff[eè]|deliveroo|glovo|just ?eat|uber ?eats|mcdonald|burger|bistrot|\bpub\b|gelat|pasticc|starbucks|kfc|poke|panific|forno|aperitiv|enoteca/],
 ['Trasporti',/trenitalia|\bitalo\b|\batm\b|atac|\bgtt\b|\buber\b|taxi|free ?now|benzin|carburant|\beni\b|\bq8\b|tamoil|\besso\b|\bshell\b|autostrad|telepass|parchegg|\bbolt\b|\blime\b|car ?sharing|share ?now|enjoy|flixbus|trenord|metro|mobike|dott/],
 ['Viaggi',/ryanair|easyjet|ita airways|wizz|vueling|booking\.com|airbnb|hotel|expedia|ostello|hostel|volotea/],
 ['Casa',/affitto|condomin|ikea|leroy|brico|obi\b|maison du monde|tecnomat/],
 ['Shopping',/amazon|zalando|\bzara\b|h&m|decathlon|uniqlo|mediaworld|unieuro|euronics|apple store|shein|vinted|ebay|primark|\bovs\b|sephora|douglas|coin\b|rinascente|nike|adidas/],
 ['Salute',/farmac|medic|dentist|ospedal|clinic|ottic|analisi|sanitar|parafarm/],
 ['Svago',/cinema|teatro|concert|ticketone|museo|libreria|feltrinelli|mondadori|\bsteam\b|playstation|nintendo|xbox|\buci\b|the space|vivaticket/]];
const norm=t=>String(t||'').toLowerCase().replace(/\d+/g,' ').replace(/[^a-zà-ù&\s.]/g,' ').replace(/\s+/g,' ').trim().split(' ').slice(0,3).join(' ');
function learned(){const m={};Object.keys(months).sort().forEach(k=>months[k].forEach(i=>{const n=norm(i.t);if(n)m[n]=i.c}));return m}
function guess(t,lm){const n=norm(t);if(n&&lm&&lm[n])return lm[n];const s=' '+String(t||'').toLowerCase()+' ';for(const[c,r]of RULES)if(r.test(s))return c;return'Altro'}
function catList(){const set=new Set(CATS);Object.values(months).forEach(a=>a.forEach(i=>set.add(i.c)));return[...set]}

/* ---------- add / edit ---------- */
let edit=null,catPicked=null,catTouched=false;
function paintCats(){$('#aCats').innerHTML=catList().map(c=>`<button type="button" class="${c===catPicked?'on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}
function openAdd(it){
  edit=it||null;catTouched=!!it;catPicked=it?it.c:'Altro';
  $('#aT').textContent=it?'Modifica spesa':'Nuova spesa';
  $('#aAmt').value=it?String(it.a).replace('.',','):'';$('#aDesc').value=it?.t||'';$('#aNew').value='';
  const t=today();$('#aDate').value=it?.d||(view===t.slice(0,7)?t:view+'-01');
  $('#aDel').hidden=!it;paintCats();$('#dAdd').showModal();setTimeout(()=>$('#aAmt').focus(),30);
}
$('#aCats').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;catPicked=b.dataset.c;catTouched=true;$('#aNew').value='';paintCats()};
$('#aDesc').oninput=()=>{if(catTouched)return;catPicked=guess($('#aDesc').value,learned());paintCats()};
$('#aNew').oninput=()=>{catTouched=true;const v=$('#aNew').value.trim();if(v){catPicked=null;paintCats()}};
$('#fAdd').onsubmit=e=>{e.preventDefault();
  const a=num($('#aAmt').value),d=$('#aDate').value;
  if(!(a>0)){$('#aAmt').setCustomValidity('Scrivi un importo valido');$('#aAmt').reportValidity();$('#aAmt').setCustomValidity('');return}
  const nc=$('#aNew').value.trim();const c=nc?nc[0].toUpperCase()+nc.slice(1):(catPicked||'Altro');
  const it={id:edit?.id||uidGen(),d,a:Math.round(a*100)/100,t:$('#aDesc').value.trim(),c,s:edit?.s||'m',ts:edit?.ts||Date.now()};
  if(edit)removeItem(edit.id);
  addItems([it]);$('#dAdd').close();
  if(d.slice(0,7)!==view){view=d.slice(0,7);render()}
  toast(edit?'Spesa aggiornata':`${f2(it.a)} aggiunti a ${it.c}`);
};
$('#aDel').onclick=()=>{const it=removeItem(edit.id);$('#dAdd').close();render();toast('Spesa eliminata','Annulla',()=>addItems([it]))};
$('#addB').onclick=$('#addB2').onclick=()=>openAdd();
$('#rows').onclick=e=>{const b=e.target.closest('[data-id]');if(b){const it=findItem(b.dataset.id);if(it)openAdd(it)}};
$('#cats').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;fil.cat=fil.cat===b.dataset.c?null:b.dataset.c;showAll=false;render();$('#rows').scrollIntoView({behavior:'smooth',block:'start'})};
$('#q').oninput=e=>{fil.q=e.target.value;rows(S)};
$('#moreB').onclick=()=>{showAll=true;rows(S)};
$('#prevM').onclick=()=>{view=addM(view,-1);fil.cat=null;showAll=false;render()};
$('#nextM').onclick=()=>{view=addM(view,1);fil.cat=null;showAll=false;render()};
$('#lockB').onclick=lock;

/* ---------- CSV ---------- */
let C=null;
function parseCSV(text){
  text=text.replace(/^﻿/,'');
  const lines=text.split(/\r?\n/).filter(l=>l.trim()).slice(0,40);
  const cnt=(l,ch)=>l.split(ch).length-1;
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
const reDMY=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/,reYMD=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/;
const ymd=(y,m,d)=>m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate()?`${y}-${pad(m)}-${pad(d)}`:null;
function pDate(s,ord){s=String(s||'').trim();let m;
  if(m=s.match(reYMD))return ymd(+m[1],+m[2],+m[3]);
  if(m=s.match(reDMY)){let a=+m[1],b=+m[2],y=+m[3];if(y<100)y+=2000;return ord==='mdy'?ymd(y,a,b):ymd(y,b,a)}
  return null}
function pAmt(s,dec){let t=String(s||'').replace(/[^\d,.\-()]/g,'');if(!/\d/.test(t))return null;const neg=/-|\(/.test(t);t=t.replace(/[()\-]/g,'');
  t=dec===','?t.replace(/\./g,'').replace(',','.'):t.replace(/,/g,'');const v=parseFloat(t);return isFinite(v)?(neg?-v:v):null}
function analyse(rowsAll){
  let hi=0;for(let i=0;i<Math.min(rowsAll.length-1,30);i++){const a=rowsAll[i],b=rowsAll[i+1];if(a.length>=2&&!a.some(c=>pDate(c))&&b.some(c=>pDate(c))&&b.length>=a.length-1){hi=i;break}}
  const head=rowsAll[hi],data=rowsAll.slice(hi+1),nc=Math.max(...rowsAll.slice(hi).map(r=>r.length));
  const H=Array.from({length:nc},(_,i)=>head[i]||'Colonna '+(i+1));
  const col=i=>data.map(r=>r[i]||'');
  const score=(i,fn)=>col(i).slice(0,200).filter(fn).length;
  const by=re=>H.findIndex(h=>re.test(h));
  let dI=by(/data (contabile|operazione)|^data$|^date$|booking|transaction date|data/i);if(dI<0||score(dI,c=>pDate(c))<data.length*.5)dI=H.map((_,i)=>score(i,c=>pDate(c))).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  let aI=by(/importo|amount|addebit|uscit|debit|valore|totale|€|eur/i);
  if(aI<0||aI===dI)aI=H.map((_,i)=>i===dI?-1:score(i,c=>/\d/.test(c)&&/^[\s€+\-()\d.,]+$/.test(c))).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  let tI=by(/descri|causale|dettagl|merchant|esercente|beneficiar|controparte|payee|description|nome|name|note/i);
  if(tI<0||tI===aI||tI===dI)tI=H.map((_,i)=>i===dI||i===aI?-1:col(i).slice(0,100).reduce((s,c)=>s+c.length,0)).reduce((b,v,i,a)=>v>a[b]?i:b,0);
  const cI=by(/categ/i);
  return{H,data,dI,aI,tI,cI};
}
function opts(sel,H,v,none){sel.innerHTML=(none?'<option value="-1">— Automatica</option>':'')+H.map((h,i)=>`<option value="${i}">${esc(h)}</option>`).join('');sel.value=String(v)}
function buildRows(){
  const{data}=C,dI=+$('#mD').value,aI=+$('#mA').value,tI=+$('#mT').value,cI=+$('#mC').value;
  const vals=data.map(r=>r[aI]||'');
  const dec=vals.filter(v=>/,\d{1,2}\s*€?$/.test(v)).length>=vals.filter(v=>/\.\d{1,2}\s*€?$/.test(v)).length?',':'.';
  const ds=data.map(r=>r[dI]||'');let ord='dmy';
  for(const s of ds){const m=String(s).match(reDMY);if(m){if(+m[1]>12){ord='dmy';break}if(+m[2]>12){ord='mdy';break}}}
  const amts=vals.map(v=>pAmt(v,dec));
  if(!C.sign){const nz=amts.filter(v=>v);C.sign=nz.filter(v=>v<0).length>nz.length*.3?'neg':'pos';document.querySelector(`input[name=sg][value=${C.sign}]`).checked=true}
  const lm=learned(),seen=new Set();Object.values(months).forEach(a=>a.forEach(i=>seen.add(i.d+'|'+i.a.toFixed(2)+'|'+norm(i.t))));
  const ok=[];let skip=0,dup=0;
  data.forEach((r,j)=>{const d=pDate(r[dI],ord);let a=amts[j];if(!d||a==null||!a){skip++;return}
    if(C.sign==='neg'){if(a>0){skip++;return}a=-a}else if(a<0){skip++;return}
    a=Math.round(a*100)/100;const t=(r[tI]||'').replace(/\s+/g,' ').slice(0,120);
    const key=d+'|'+a.toFixed(2)+'|'+norm(t);if(seen.has(key)){dup++;return}seen.add(key);
    let c=cI>=0&&r[cI]?r[cI].trim():'';c=c?c[0].toUpperCase()+c.slice(1):guess(t,lm);
    ok.push({id:uidGen()+j,d,a,t,c,s:'c',ts:Date.now()})});
  C.ok=ok;
  const tot=sum(ok),ms=new Set(ok.map(i=>i.d.slice(0,7)));
  $('#cSum').textContent=ok.length?`${ok.length} spese per ${f0(tot)}, in ${ms.size} ${ms.size===1?'mese':'mesi'}`+(dup||skip?` · ${[dup?dup+' già presenti':'',skip?skip+' righe saltate (entrate o non valide)':''].filter(Boolean).join(', ')}`:''):'Nessuna spesa riconosciuta: controlla le colonne e il segno.';
  $('#cPv').innerHTML='<tr><th>Data</th><th>Descrizione</th><th>Categoria</th><th style="text-align:end">Importo</th></tr>'+ok.slice(0,8).map(i=>`<tr><td>${dShort(i.d)} ${i.d.slice(2,4)}</td><td>${esc(i.t.slice(0,34))}</td><td>${esc(i.c)}</td><td class="n">${f2(i.a)}</td></tr>`).join('');
  $('#cGo').hidden=!ok.length;$('#cGo').textContent=`Importa ${ok.length} spese`;
}
function loadFile(file){
  if(!file)return;const r=new FileReader();
  r.onload=()=>{let txt=String(r.result);if(txt.includes(String.fromCharCode(65533))){const r2=new FileReader();r2.onload=()=>go(String(r2.result));r2.readAsText(file,'windows-1252');return}go(txt)};
  const go=txt=>{const all=parseCSV(txt);if(all.length<2){toast('Il file sembra vuoto o non è un CSV');return}
    C=analyse(all);C.sign=null;opts($('#mD'),C.H,C.dI);opts($('#mA'),C.H,C.aI);opts($('#mT'),C.H,C.tI);opts($('#mC'),C.H,C.cI,true);
    $('#c1').hidden=true;$('#c2').hidden=false;buildRows()};
  r.readAsText(file,'utf-8');
}
function openCsv(){C=null;$('#c1').hidden=false;$('#c2').hidden=true;$('#cGo').hidden=true;$('#cFile').value='';$('#dCsv').showModal()}
$('#csvB').onclick=openCsv;
$('#cFile').onchange=e=>loadFile(e.target.files[0]);
const dz=$('#drop');
dz.ondragover=e=>{e.preventDefault();dz.classList.add('ov')};dz.ondragleave=()=>dz.classList.remove('ov');
dz.ondrop=e=>{e.preventDefault();dz.classList.remove('ov');loadFile(e.dataTransfer.files[0])};
['#mD','#mA','#mT','#mC'].forEach(s=>$(s).onchange=()=>{C.sign=document.querySelector('input[name=sg]:checked')?.value;buildRows()});
document.querySelectorAll('input[name=sg]').forEach(r=>r.onchange=()=>{C.sign=r.value;buildRows()});
$('#cGo').onclick=()=>{const ok=C.ok;if(!ok?.length)return;addItems(ok);$('#dCsv').close();
  const last=ok.map(i=>i.d).sort().pop().slice(0,7);if(!months[view]?.length)view=last;render();
  const ids=new Set(ok.map(i=>i.id));
  toast(`${ok.length} spese importate`,'Annulla',()=>{const ks=new Set();for(const k in months){const n=months[k].length;months[k]=months[k].filter(i=>!ids.has(i.id));if(months[k].length!==n)ks.add(k)}ks.forEach(saveMonth);render()})};

/* ---------- settings ---------- */
function openSet(){$('#sBud').value=settings?.budget?String(settings.budget).replace('.',','):'';$('#sLock').value=String(settings?.lockMin??5);
  $('#sFace').textContent=passkeyId()?'Disattiva Face ID':'Attiva Face ID';$('#sMsg').textContent='';$('#dSet').showModal()}
$('#setB').onclick=openSet;
$('#fSet').onsubmit=e=>{e.preventDefault();const b=num($('#sBud').value);settings={...settings,budget:b>0?b:0,lockMin:+$('#sLock').value};saveSettings();$('#dSet').close();render();bump();toast('Impostazioni salvate')};
$('#sFace').onclick=async()=>{if(passkeyId()){setPasskey(null);$('#sFace').textContent='Attiva Face ID';$('#sMsg').textContent='Face ID disattivato su questo dispositivo.';return}
  try{setPasskey(await regPasskey());$('#sFace').textContent='Disattiva Face ID';$('#sMsg').textContent='Face ID attivo su questo dispositivo.'}catch(e){$('#sMsg').textContent=FACE_NO}};
$('#sExp').onclick=()=>{
  const all=Object.values(months).flat().sort((a,b)=>a.d.localeCompare(b.d));
  if(!all.length){$('#sMsg').textContent='Non ci sono spese da esportare.';return}
  const q=v=>/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
  const csv='\uFEFFData;Importo;Descrizione;Categoria\n'+all.map(i=>[i.d.slice(8)+'/'+i.d.slice(5,7)+'/'+i.d.slice(0,4),i.a.toFixed(2).replace('.',','),q(i.t||''),q(i.c)].join(';')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='spese-'+today()+'.csv';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  $('#sMsg').textContent=all.length+' spese esportate.'};
$('#sOut').onclick=()=>{$('#dSet').close();signOut(auth)};
$('#sPin').onclick=()=>{$('#dSet').close();L.change=true;unlocked=false;$('#app').hidden=true;L.el.hidden=false;lockUI('Cambia PIN','Inserisci il PIN attuale','old')};
$('#sWipe').onclick=()=>{$('#dSet').close();confirmBox('Eliminare tutte le spese?','Tutti i mesi verranno cancellati. Budget e PIN restano. Non si può annullare.','Elimina tutto',()=>{Object.keys(months).forEach(k=>{months[k]=[];saveMonth(k)});render();toast('Spese eliminate')})};
function confirmBox(t,p,b,fn){$('#okT').textContent=t;$('#okP').textContent=p;$('#okGo').textContent=b;$('#okGo').onclick=()=>{$('#dOk').close();fn()};$('#dOk').showModal()}
document.addEventListener('click',e=>{if(e.target.closest('[data-close]'))e.target.closest('dialog').close()});

/* ---------- toast ---------- */
let tT=0;
function toast(m,act,fn){$('#tMsg').textContent=m;const b=$('#tAct');b.hidden=!act;if(act){b.textContent=act;b.onclick=()=>{fn();$('#toast').hidden=true}}$('#toast').hidden=false;clearTimeout(tT);tT=setTimeout(()=>$('#toast').hidden=true,act?7000:3000)}

/* ---------- login ---------- */
$('#lkLog').onsubmit=async e=>{e.preventDefault();$('#lkM').textContent='Accesso…';
  try{await signInWithEmailAndPassword(auth,$('#lgMail').value.trim(),$('#lgPw').value);$('#lgPw').value=''}
  catch(err){$('#lkM').textContent=/invalid|wrong|user-not-found/.test(err.code||'')?'Email o password non corretti.':err.code==='auth/too-many-requests'?'Troppi tentativi: riprova tra poco.':err.code==='auth/network-request-failed'?'Nessuna connessione.':'Accesso non riuscito ('+(err.code||'errore')+').'}};
$('#lgReset').onclick=async()=>{const m=$('#lgMail').value.trim();if(!m){$('#lkM').textContent='Scrivi prima la tua email.';return}
  try{await sendPasswordResetEmail(auth,m);$('#lkM').textContent='Ti ho mandato un\u2019email per reimpostare la password.'}catch(e){$('#lkM').textContent='Non riesco a inviare l\u2019email.'}};

/* ---------- boot ---------- */
function stop(){unsubs.forEach(u=>u());unsubs=[];months={};settings=null;ready=false;uid=null;unlocked=false;$('#app').hidden=true;L.el.hidden=false}
function start(u){
  uid=u.uid;let gotS=false,gotM=false,serverS=false;
  const loadT=setTimeout(()=>{if(!ready)$('#lkS').textContent='I dati non rispondono ancora. Controlla la connessione.'},10000);
  const err=e=>{clearTimeout(loadT);console.error(e);$('#lkS').textContent=e.code==='permission-denied'?'Accesso negato dal database: controlla le regole di Firestore.':'Non riesco a leggere i dati ('+(e.code||'errore')+').'};
  const go=()=>{
    if(ready||!gotS||!gotM)return;
    // Senza impostazioni salvate, il PIN si crea solo dopo una risposta del server (mai da una cache vuota).
    if(!settings?.pin&&!serverS)return;
    ready=true;clearTimeout(loadT);
    if(!settings?.pin)lockUI('Crea il tuo PIN','Scegli un PIN di 4–6 cifre: lo userai per aprire l\u2019app su questo telefono.','set1');
    else lock();
  };
  unsubs.push(onSnapshot(doc(fs,'users',uid,'meta','settings'),{includeMetadataChanges:true},snap=>{
    gotS=true;if(!snap.metadata.fromCache)serverS=true;if(snap.exists())settings={...snap.data()};go();render()},err));
  unsubs.push(onSnapshot(collection(fs,'users',uid,'months'),snap=>{
    const nm={};snap.docs.forEach(d=>{const it=d.data().items;nm[d.id]=Array.isArray(it)?it.map(x=>({...x})):[]});
    months=nm;gotM=true;go();render()},err));
}
if(!firebaseConfig||!firebaseConfig.apiKey||/INSERISCI/.test(firebaseConfig.apiKey)){
  lockUI('Spese','Manca la configurazione di Firebase: compila firebase-config.js (vedi README).','none');
}else{
  fbApp=initializeApp(firebaseConfig);auth=getAuth(fbApp);
  fs=initializeFirestore(fbApp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()}),ignoreUndefinedProperties:true});
  onAuthStateChanged(auth,u=>{stop();if(u){lockUI('Spese','Caricamento…','none');start(u)}else lockUI('Accedi','Entra con l\u2019account che hai creato su Firebase.','login')});
}
