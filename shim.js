/* VX 사이트용 연결 코드: 구글 로그인 + Firestore (아티팩트 claude.use 대체) */
(function(){
var CFG={"apiKey":"AIzaSyDKUS5Au370DE5IZqCsdKnGEpBFSlNSH6w","authDomain":"blackx-mathematics.firebaseapp.com","projectId":"blackx-mathematics","storageBucket":"blackx-mathematics.firebasestorage.app","messagingSenderId":"632639368253","appId":"1:632639368253:web:e800bc144ed0c2ce874e54"};
var OWNERS=['dbs6109@gmail.com','blackxmathematics@gmail.com'],OWNER=OWNERS[0],ADMN=['원장','부원장','실장','과학'];
firebase.initializeApp(CFG);
var auth=firebase.auth(),fs=firebase.firestore();
try{fs.settings({ignoreUndefinedProperties:true,cacheSizeBytes:100*1024*1024})}catch(e){}
try{fs.enablePersistence({synchronizeTabs:true}).catch(function(e){console.warn('[VX] 기기 저장 못 씀',e&&e.code)})}catch(e){}
var VX=window.__vx={fs:fs,auth:auth,email:'',isAdmin:false,staffAuth:null};

/* Firestore는 배열 안 배열을 못 담아서 그런 배열만 글자로 바꿔 저장 */
function enc(v){if(Array.isArray(v)){if(v.some(Array.isArray))return {__a:JSON.stringify(v)};return v.map(enc)}
  if(v&&typeof v==='object'){var o={};for(var k in v){if(k==='')continue;o[k]=enc(v[k])}return o}return v}
function dec(v){if(Array.isArray(v))return v.map(dec);
  if(v&&typeof v==='object'){if(typeof v.__a==='string'&&Object.keys(v).length===1){try{return JSON.parse(v.__a)}catch(e){return []}}var o={};for(var k in v)o[k]=dec(v[k]);return o}return v}
VX.enc=enc;VX.dec=dec;
function E(e){var x=new Error(e&&e.message||'error');x.code=(e&&e.code||'').replace(/-/g,'_');return x}
var TS=function(){return firebase.firestore.FieldValue.serverTimestamp()};
function wrap(x){var o=enc(x);o._u=TS();return o}
function strip(d){var o=dec(d);delete o._u;return o}
function ums(d){var u=d&&d._u;return u&&u.toMillis?u.toMillis():0}
function docShim(c,id){var ref=fs.collection(c).doc(id);return {
  set:function(x){return ref.set(wrap(x)).catch(function(e){throw E(e)})},
  update:function(x){return ref.set(wrap(x),{merge:true}).catch(function(e){throw E(e)})},
  delete:function(){var b=fs.batch();b.delete(ref);b.set(fs.collection('zdel').doc(c+'__'+id),{c:c,id:id,_u:TS()});return b.commit().catch(function(e){throw E(e)})},
  get:function(){return ref.get().then(function(d){return {id:d.id,exists:d.exists,data:function(){return d.exists?strip(d.data()):undefined}}})}}}

/* 바뀐 것만 받기: 처음 한 번 전체를 받고, 그 뒤로는 기기 저장본 + 바뀐 문서만 */
var LK='vxsync_'+(CFG.projectId)+'_';
function getLast(k){try{return +localStorage.getItem(LK+k)||0}catch(e){return 0}}
function setLast(k,v){try{localStorage.setItem(LK+k,String(v))}catch(e){}}
var HANDLERS={},tombOn=false;
function tombListen(){if(tombOn)return;tombOn=true;var last=getLast('zdel');
  function go(t){fs.collection('zdel').where('_u','>',firebase.firestore.Timestamp.fromMillis(t)).onSnapshot(function(s){var mx=t;
    s.docChanges().forEach(function(ch){var d=ch.doc.data(),u=ums(d);if(u>mx)mx=u;var h=HANDLERS[d.c];if(h)h.tomb(d.id,u)});if(mx>t)setLast('zdel',mx)},function(e){console.error('[VX] zdel',e)})}
  if(!last){last=Date.now()-600000;setLast('zdel',last)}go(last)}
function colListen(c,cb,err){var ref=fs.collection(c),local={},lu={},last=getLast(c),unsub=null,dead=false;
  function emit(){cb({docs:Object.keys(local).map(function(id){return {id:id,data:function(){return JSON.parse(JSON.stringify(local[id]))}}})})}
  HANDLERS[c]={tomb:function(id,u){if(local[id]&&(lu[id]||0)<=u){delete local[id];delete lu[id];emit()}}};
  function put(d){var x=d.data();local[d.id]=strip(x);lu[d.id]=ums(x)}
  function delta(t){if(dead)return;unsub=ref.where('_u','>',firebase.firestore.Timestamp.fromMillis(t)).onSnapshot(function(s){var mx=t,ch=false;
      s.docChanges().forEach(function(x){if(x.type==='removed')return;put(x.doc);ch=true;var u=lu[x.doc.id];if(u>mx)mx=u});
      if(ch)emit();if(mx>t){setLast(c,mx)}},function(e){console.error('[VX]',c,e);if(err)err(E(e))})}
  function full(){return ref.get().then(function(s){local={};lu={};var mx=0;s.docs.forEach(function(d){put(d);if(lu[d.id]>mx)mx=lu[d.id]});
      var t=Math.max(mx,Date.now()-600000);setLast(c,t);emit();delta(t)})}
  if(last){ref.get({source:'cache'}).then(function(s){if(!s.size)return full();s.docs.forEach(put);emit();delta(last)}).catch(function(){return full()}).catch(function(e){console.error(e);if(err)err(E(e))})}
  else full().catch(function(e){console.error(e);if(err)err(E(e))});
  tombListen();
  return function(){dead=true;if(unsub)unsub()}}
var dbShim={
  collection:function(c){var ref=fs.collection(c);return {
    onSnapshot:function(cb,err){return colListen(c,cb,err)},
    doc:function(id){return docShim(c,id)},
    get:function(){return ref.get().then(function(s){return {docs:s.docs.map(function(d){return {id:d.id,data:function(){return strip(d.data())}}})}})}}},
  doc:function(p){var a=p.split('/');return docShim(a[0],a[1])}};

/* 월간 리포트: 요청문 복사 → Claude에 붙여넣기 → 답 붙여넣기 */
var AI_URL='https://vx-ai.blackxmathematics.workers.dev';
function sampleShim(pr,opt){if(!AI_URL)return pasteShim(pr,opt&&opt.plain);opt=opt||{};
  return auth.currentUser.getIdToken().then(function(tk){return fetch(AI_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tk},body:JSON.stringify({prompt:pr,fast:opt.modelTier==='fast',max:opt.max||2500})})})
  .then(function(r){return r.json().then(function(j){if(!r.ok||!j.text){var e=new Error(j.error||('AI 오류 '+r.status));e.code='ai';throw e}return {text:j.text}})})
  .catch(function(e){if(e&&e.code==='ai'&&/login required|not staff|origin not allowed/.test(e.message))throw e;console.warn('AI 직접 호출 실패, 붙여넣기로 바꿔요',e);return pasteShim(pr,opt.plain)})}
function pasteShim(pr,plain){return new Promise(function(res,rej){
  var w=document.createElement('div');w.id='vxai';
  w.innerHTML='<div class="vxai-c"><h3>Claude로 문장 쓰기</h3><ol><li><b>요청문 복사</b>를 누르고 Claude 창에 붙여넣어 보내 주세요.</li><li>Claude가 준 답을 통째로 복사해서 아래 칸에 붙여넣어 주세요.</li></ol>'+
   '<div class="vxai-r"><button type="button" class="btn pri" id="vxcp">요청문 복사</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Claude 열기</a></div>'+
   '<textarea id="vxans" placeholder="Claude의 답을 여기에 붙여넣기"></textarea><div class="vxai-r"><span class="sp"></span><button type="button" class="btn" id="vxno">취소</button><button type="button" class="btn pri" id="vxok">넣기</button></div></div>';
  document.body.appendChild(w);
  function close(){w.remove()}
  w.querySelector('#vxcp').onclick=function(){var b=this;(navigator.clipboard?navigator.clipboard.writeText(pr):Promise.reject()).then(function(){b.textContent='복사했어요 ✓'}).catch(function(){var t=document.createElement('textarea');t.value=pr;document.body.appendChild(t);t.select();try{document.execCommand('copy');b.textContent='복사했어요 ✓'}catch(e){}t.remove()})};
  w.querySelector('#vxno').onclick=function(){close();var e=new Error('cancel');e.code='cancel';rej(e)};
  w.querySelector('#vxok').onclick=function(){var t=w.querySelector('#vxans').value;if(plain?!t.trim():!/\{[\s\S]*\}/.test(t)){w.querySelector('#vxans').focus();return}close();res({text:t})};
})}

window.claude={use:function(k){
  if(k==='db')return Promise.resolve(VX.email?dbShim:null);
  if(k==='user')return Promise.resolve(VX.email?{canEdit:function(){return Promise.resolve(VX.isAdmin)},isOwner:function(){return Promise.resolve(OWNERS.indexOf(VX.email)>=0)},can:function(){return Promise.resolve(true)},id:function(){return Promise.resolve(auth.currentUser&&auth.currentUser.uid)}}:null);
  if(k==='sample')return Promise.resolve(VX.email?sampleShim:null);
  return Promise.resolve(null)}};

/* 노션 보관 자료: archive/part0.. 에 JSON 글자를 나눠 담음 */
VX.loadArc=function(){return fs.collection('archive').get().then(function(s){var ps=s.docs.map(function(d){return d.data()}).filter(function(d){return typeof d.t==='string'}).sort(function(a,b){return a.i-b.i});if(!ps.length)return null;return JSON.parse(ps.map(function(p){return p.t}).join(''))}).catch(function(){return null})};


/* 처음 한 번: 아티팩트에서 내보낸 자료 가져오기 (원장·관리자 전용) */
VX.importRaw=async function(J,log){var raw=J.raw||J,n=0,b=fs.batch(),k=0;
  for(var c in raw){var o=raw[c]||{};for(var id in o){b.set(fs.collection(c).doc(id),wrap(o[id]));k++;n++;if(k>=400){await b.commit();b=fs.batch();k=0;log&&log(n+'개 저장…')}}}
  if(k)await b.commit();return n};
VX.importArc=async function(text){JSON.parse(text);var old=await fs.collection('archive').get();var b=fs.batch();old.docs.forEach(function(d){b.delete(d.ref)});await b.commit();
  var size=250000,parts=[];for(var i=0;i<text.length;i+=size)parts.push(text.slice(i,i+size));
  for(var j=0;j<parts.length;j++)await fs.collection('archive').doc('part'+j).set({i:j,t:parts[j]});return parts.length};

/* 로그인 화면 */
var GLOGO="<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"92\" height=\"80\" viewBox=\"0 0 46 40\" aria-label=\"VX\"><defs><linearGradient id=\"g_vxv\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#9a3a47\"/><stop offset=\"1\" stop-color=\"#6a1c28\"/></linearGradient><linearGradient id=\"g_vxx\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#e2c579\"/><stop offset=\".6\" stop-color=\"#c29a45\"/><stop offset=\"1\" stop-color=\"#a07c2e\"/></linearGradient><linearGradient id=\"g_vxl\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#c29a45\" stop-opacity=\"0\"/><stop offset=\".5\" stop-color=\"#c29a45\"/><stop offset=\"1\" stop-color=\"#c29a45\" stop-opacity=\"0\"/></linearGradient></defs><path fill=\"url(#g_vxv)\" d=\"M13.1494140625 31.2900390625 3.4814453125 10.7939453125Q3.2236328125 10.0849609375 2.75634765625 9.851318359375Q2.2890625 9.61767578125 1.78955078125 9.6015625Q1.2900390625 9.58544921875 0.88720703125 9.55322265625Q0.548828125 9.52099609375 0.427978515625 9.416259765625Q0.30712890625 9.3115234375 0.30712890625 8.95703125Q0.30712890625 8.77978515625 0.4521484375 8.45751953125Q0.59716796875 8.13525390625 0.85498046875 8.13525390625H11.4091796875Q11.68310546875 8.13525390625 11.820068359375 8.45751953125Q11.95703125 8.77978515625 11.95703125 8.95703125Q11.95703125 9.48876953125 11.42529296875 9.55322265625Q10.4423828125 9.6015625 9.7978515625 9.6337890625Q9.1533203125 9.666015625 9.1533203125 10.052734375Q9.1533203125 10.13330078125 9.20166015625 10.26220703125L15.6953125 25.40869140625L21.44775390625 10.74560546875Q21.47998046875 10.61669921875 21.47998046875 10.568359375Q21.47998046875 10.0849609375 20.6904296875 9.851318359375Q19.90087890625 9.61767578125 18.90185546875 9.55322265625Q18.3701171875 9.48876953125 18.3701171875 8.95703125Q18.3701171875 8.77978515625 18.507865716120936 8.45751953125Q18.64561424474187 8.13525390625 18.921111301983746 8.13525390625H26.294709010516254Q26.57020606775813 8.13525390625 26.707954596379064 8.45751953125Q26.845703125 8.77978515625 26.845703125 8.95703125Q26.845703125 9.3115234375 26.724853515625 9.42431640625Q26.60400390625 9.537109375 26.265625 9.55322265625Q25.36328125 9.58544921875 24.855712890625 9.722412109375Q24.34814453125 9.859375 24.07421875 10.1171875Q23.80029296875 10.375 23.623046875 10.7939453125L15.13134765625 31.2900390625Z\"/><path fill=\"url(#g_vxx)\" d=\"M22.11181640625 31.0Q21.85400390625 31.0 21.708984375 30.677734375Q21.56396484375 30.35546875 21.56396484375 30.17822265625Q21.56396484375 29.8076171875 21.684814453125 29.7109375Q21.8056640625 29.6142578125 22.14404296875 29.58203125Q22.546875 29.53369140625 23.054443359375 29.453125Q23.56201171875 29.37255859375 24.085693359375 29.122802734375Q24.609375 28.873046875 25.060546875 28.34130859375L31.84423828125 20.41357421875L24.81884765625 10.7939453125Q24.416015625 10.1494140625 23.863636363636363 9.915771484375Q23.311257102272727 9.68212890625 22.767933238636363 9.6337890625Q22.224609375 9.58544921875 21.82177734375 9.55322265625Q21.4833984375 9.52099609375 21.362548828125 9.416259765625Q21.24169921875 9.3115234375 21.24169921875 8.95703125Q21.24169921875 8.77978515625 21.38671875 8.45751953125Q21.53173828125 8.13525390625 21.78955078125 8.13525390625H32.983073535527566Q33.26220703125 8.13525390625 33.399169921875 8.45751953125Q33.5361328125 8.77978515625 33.5361328125 8.95703125Q33.5361328125 9.48876953125 33.00439453125 9.55322265625Q31.58642578125 9.61767578125 31.111083984375 9.74658203125Q30.6357421875 9.87548828125 30.6357421875 10.2138671875Q30.6357421875 10.29443359375 30.71630859375 10.42333984375L35.45361328125 16.96533203125L40.1748046875 10.74560546875Q40.28759765625 10.592145647321427 40.28759765625 10.42333984375Q40.28759765625 10.052734375 39.715576171875 9.8271484375Q39.1435546875 9.6015625 38.2734375 9.55322265625Q37.74169921875 9.48876953125 37.74169921875 8.95703125Q37.74169921875 8.77978515625 37.878662109375 8.45751953125Q38.015625 8.13525390625 38.28955078125 8.13525390625H45.62109375Q45.89501953125 8.13525390625 46.031982421875 8.45751953125Q46.1689453125 8.77978515625 46.1689453125 8.95703125Q46.1689453125 9.3115234375 46.048095703125 9.416259765625Q45.92724609375 9.52099609375 45.5888671875 9.55322265625Q45.2021484375 9.58544921875 44.694580078125 9.641845703125Q44.18701171875 9.6982421875 43.663330078125 9.93994140625Q43.1396484375 10.181640625 42.67236328125 10.7939453125L36.42041015625 18.3349609375L43.96142578125 28.34130859375Q44.38037109375 28.98583984375 44.90617290296053 29.219482421875Q45.431974712171055 29.453125 45.95777652138158 29.493408203125Q46.48357833059211 29.53369140625 46.8779296875 29.58203125Q47.21630859375 29.6142578125 47.337158203125 29.7109375Q47.4580078125 29.8076171875 47.4580078125 30.17822265625Q47.4580078125 30.35546875 47.321044921875 30.677734375Q47.18408203125 31.0 46.91015625 31.0H35.55029296875Q35.2763671875 31.0 35.139404296875 30.677734375Q35.00244140625 30.35546875 35.00244140625 30.17822265625Q35.00244140625 29.646484375 35.5341796875 29.58203125Q36.6298828125 29.6142578125 37.3388671875 29.477294921875Q38.0478515625 29.34033203125 38.0478515625 29.08251953125Q38.0478515625 28.82470703125 37.6611328125 28.2607421875L32.7626953125 21.654296875L27.59033203125 28.3896484375Q27.49365234375 28.53208984375 27.49365234375 28.66357421875Q27.49365234375 29.05029296875 28.1865234375 29.2919921875Q28.87939453125 29.53369140625 29.81396484375 29.58203125Q30.345703125 29.646484375 30.345703125 30.17822265625Q30.345703125 30.35546875 30.208740234375 30.677734375Q30.07177734375 31.0 29.7978515625 31.0Z\"/><rect x=\"3\" y=\"36\" width=\"40\" height=\"1.1\" fill=\"url(#g_vxl)\"/></svg>",GICON="<svg width=\"18\" height=\"18\" viewBox=\"0 0 48 48\"><path fill=\"#FFC107\" d=\"M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z\"/><path fill=\"#FF3D00\" d=\"M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z\"/><path fill=\"#4CAF50\" d=\"M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z\"/><path fill=\"#1976D2\" d=\"M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z\"/></svg>";
function gate(html){var g=document.getElementById('vxgate');if(!g){g=document.createElement('div');g.id='vxgate';document.body.appendChild(g)}g.innerHTML='<div class="vxg-wm">VX</div><div class="vxg-c"><div class="vxg-logo">'+GLOGO+'</div><div class="vxg-acad"><div><img src="emb_veda.png" alt="">베다수학과학학원</div><div><img src="emb_blackx.png" alt="">블랙엑스수학학원</div></div>'+html+'</div><div class="vxg-foot">BLACK X · VEDA ACADEMY</div>';return g}
function login(){var p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  auth.signInWithPopup(p).catch(function(e){if(e&&/popup/.test(e.code||''))auth.signInWithRedirect(p);else gate('<h3>다시 시도해 주세요</h3><p class="vxg-e">로그인하지 못했어요.</p><button class="vxg-b" id="vxin">'+GICON+' 구글 계정으로 로그인</button>').querySelector('#vxin').onclick=login})}
VX.signOut=function(){auth.signOut().then(function(){location.reload()})};
VX.saveStaffAuth=function(o){return fs.doc('meta/staffAuth').set(wrap(o))};
var started=false;
function idLogin(){var g=document.getElementById('vxgate'),id=g.querySelector('#vxid').value.trim(),pw=g.querySelector('#vxpw').value,e=g.querySelector('#vxerr');e.textContent='';if(!id||!pw){e.textContent='아이디와 비밀번호를 넣어 주세요.';return}
  fs.doc('logins/'+id.toLowerCase()).get().then(function(d){if(!d.exists)throw {code:'noid'};return auth.signInWithEmailAndPassword(d.data().email,pw)}).catch(function(x){e.textContent=x&&x.code==='noid'?'없는 아이디예요.':/too-many/.test(x&&x.code||'')?'여러 번 틀렸어요. 잠시 뒤에 다시 해 주세요.':'아이디나 비밀번호가 맞지 않아요.'})}
function loginGate(){var g=gate('<div class="vxg-tag">선생님 · 관리자 전용</div><h3>관리 페이지 로그인</h3><p>구글 계정이나 아이디로 로그인해 주세요.</p><button class="vxg-b" id="vxin">'+GICON+' 구글 계정으로 로그인</button><div class="vxg-or">또는</div><form id="vxidf"><input class="vxg-i" id="vxid" placeholder="아이디" autocomplete="username" autocapitalize="off"><input class="vxg-i" id="vxpw" type="password" placeholder="비밀번호" autocomplete="current-password"><button class="vxg-b vxg-dk" type="submit">아이디로 로그인</button></form><div class="vxg-n vxg-e" id="vxerr"></div><div class="vxg-n"><a href="login#teacher">처음이신가요? 선생님 가입</a> · <a href="login">학생·학부모 로그인</a> · <a href="./">홈페이지</a></div>');
  g.querySelector('#vxin').onclick=login;g.querySelector('#vxidf').onsubmit=function(ev){ev.preventDefault();idLogin()}}
function denyGate(t,m){gate('<h3>'+t+'</h3><p>'+m+'</p><button class="vxg-b" id="vxout">다른 계정으로 로그인</button>').querySelector('#vxout').onclick=function(){auth.signOut()}}
auth.onAuthStateChanged(function(u){
  if(started){if(!u)location.reload();return}
  if(!u){loginGate();return}
  var em=(u.email||'').toLowerCase();
  gate('<p class="vxg-ld">불러오는 중…</p>');
  if(OWNERS.indexOf(em)>=0){
    fs.doc('meta/staffAuth').get().catch(function(){return {exists:false}}).then(function(d){var sa=d.exists?d.data():{};
      VX.email=em;VX.staffAuth=sa;VX.isAdmin=true;var nm=(sa.names||{})[em]||(em===OWNER?'부원장':'');try{if(nm)localStorage.setItem('bx-me',nm)}catch(e){}VX.name=nm;start()});return}
  fs.doc('users/'+u.uid).get().then(function(d){var M=d.exists?d.data():null,who=(M&&(M.loginId||M.email))||em;who=String(who).replace(/[<>&"]/g,'');
    if(!M){denyGate('가입 정보가 없어요','<b>'+who+'</b><br><a href="login#join">회원가입</a>을 먼저 해 주세요.');return}
    if(M.role!=='teacher'){location.replace('login');return}
    if(M.status==='pending'){denyGate('승인을 기다리고 있어요','<b>'+who+'</b><br>관리자가 승인하면 들어올 수 있어요.');return}
    if(M.status!=='ok'){denyGate('사용이 멈춘 계정이에요','관리자에게 문의해 주세요.');return}
    VX.email=M.loginId||em;VX.uid=u.uid;VX.staffAuth={};VX.isAdmin=!!M.admin;var nm=M.tname||'';try{if(nm)localStorage.setItem('bx-me',nm)}catch(e){}VX.name=nm;start();
  }).catch(function(){denyGate('들어올 수 없는 계정이에요','관리자에게 문의해 주세요.')})});
function start(){started=true;var g=document.getElementById('vxgate');if(g)g.remove();var w=document.getElementById('vxwho');if(w)w.textContent=String(VX.email).split('@')[0];
  if(!VX.isAdmin)document.documentElement.classList.add('vx-t');
  var src=document.getElementById('appsrc');var s=document.createElement('script');s.textContent=src.textContent;document.body.appendChild(s)}
})();
