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
function sampleShim(pr){return new Promise(function(res,rej){
  var w=document.createElement('div');w.id='vxai';
  w.innerHTML='<div class="vxai-c"><h3>Claude로 문장 쓰기</h3><ol><li><b>요청문 복사</b>를 누르고 Claude 창에 붙여넣어 보내 주세요.</li><li>Claude가 준 답을 통째로 복사해서 아래 칸에 붙여넣어 주세요.</li></ol>'+
   '<div class="vxai-r"><button type="button" class="btn pri" id="vxcp">요청문 복사</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Claude 열기</a></div>'+
   '<textarea id="vxans" placeholder="Claude의 답을 여기에 붙여넣기"></textarea><div class="vxai-r"><span class="sp"></span><button type="button" class="btn" id="vxno">취소</button><button type="button" class="btn pri" id="vxok">넣기</button></div></div>';
  document.body.appendChild(w);
  function close(){w.remove()}
  w.querySelector('#vxcp').onclick=function(){var b=this;(navigator.clipboard?navigator.clipboard.writeText(pr):Promise.reject()).then(function(){b.textContent='복사했어요 ✓'}).catch(function(){var t=document.createElement('textarea');t.value=pr;document.body.appendChild(t);t.select();try{document.execCommand('copy');b.textContent='복사했어요 ✓'}catch(e){}t.remove()})};
  w.querySelector('#vxno').onclick=function(){close();var e=new Error('cancel');e.code='cancel';rej(e)};
  w.querySelector('#vxok').onclick=function(){var t=w.querySelector('#vxans').value;if(!/\{[\s\S]*\}/.test(t)){w.querySelector('#vxans').focus();return}close();res({text:t})};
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
function gate(html){var g=document.getElementById('vxgate');if(!g){g=document.createElement('div');g.id='vxgate';document.body.appendChild(g)}var br=document.querySelector('#nav .brand');g.innerHTML='<div class="vxg-c">'+(br?'<div class="vxg-br">'+br.outerHTML+'</div>':'')+html+'</div>';return g}
function login(){var p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  auth.signInWithPopup(p).catch(function(e){if(e&&/popup/.test(e.code||''))auth.signInWithRedirect(p);else gate('<p class="vxg-e">로그인하지 못했어요. 다시 눌러 주세요.</p><button class="vxg-b" id="vxin">구글 계정으로 로그인</button>').querySelector('#vxin').onclick=login})}
VX.signOut=function(){auth.signOut().then(function(){location.reload()})};
VX.saveStaffAuth=function(o){return fs.doc('meta/staffAuth').set(wrap(o))};
var started=false;
auth.onAuthStateChanged(function(u){
  if(started){if(!u)location.reload();return}
  if(!u){gate('<p>선생님 구글 계정으로 로그인해 주세요.</p><button class="vxg-b" id="vxin">구글 계정으로 로그인</button>').querySelector('#vxin').onclick=login;return}
  var em=(u.email||'').toLowerCase();
  gate('<p>불러오는 중…</p>');
  fs.doc('meta/staffAuth').get().then(function(d){var sa=d.exists?d.data():{};
    var ok=OWNERS.indexOf(em)>=0||(sa.emails||[]).indexOf(em)>=0;
    if(!ok){throw {code:'permission-denied'}}
    VX.email=em;VX.staffAuth=sa;VX.isAdmin=OWNERS.indexOf(em)>=0||(sa.admins||[]).indexOf(em)>=0;
    var nm=(sa.names||{})[em]||(em===OWNER?'부원장':'');
    try{if(nm)localStorage.setItem('bx-me',nm)}catch(e){}
    VX.name=nm;start();
  }).catch(function(e){
    gate('<p><b>'+em.replace(/[<>&"]/g,'')+'</b><br>이 계정은 아직 등록되지 않았어요.<br>관리자에게 이 이메일을 알려 주세요.</p><button class="vxg-b sec" id="vxout">다른 계정으로 로그인</button>').querySelector('#vxout').onclick=function(){auth.signOut()};
  })});
function start(){started=true;var g=document.getElementById('vxgate');if(g)g.remove();var w=document.getElementById('vxwho');if(w)w.textContent=VX.email.split('@')[0];
  if(!VX.isAdmin)document.documentElement.classList.add('vx-t');
  var src=document.getElementById('appsrc');var s=document.createElement('script');s.textContent=src.textContent;document.body.appendChild(s)}
})();
