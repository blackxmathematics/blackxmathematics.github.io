/* VX 휴대폰 앱(홈 화면) 설치 — [data-app] 버튼을 누르면 기기에 맞게 설치하거나 방법을 보여 줌 */
(function(){
var ev=null,ua=navigator.userAgent,U='https://blackxmathematics.github.io/login';
var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),and=/Android/i.test(ua);
var inapp=/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(ua);
var alone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function hide(){[].forEach.call(document.querySelectorAll('[data-app-box]'),function(b){b.style.display='none'})}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e});
window.addEventListener('appinstalled',function(){ev=null;hide();pop('설치했어요','<p>홈 화면의 VX 아이콘을 눌러 열어 주세요.</p>')});
function pop(t,h){var o=document.getElementById('vxapp');if(o)o.remove();o=document.createElement('div');o.id='vxapp';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
  o.innerHTML='<style>#vxapp{position:fixed;inset:0;z-index:999;background:rgba(80,64,34,.34);display:flex;align-items:flex-end;justify-content:center}#vxapp>div{width:100%;max-width:480px;background:#fff;color:#2a241c;border-radius:22px 22px 0 0;padding:24px 22px calc(22px + env(safe-area-inset-bottom));font-family:"Pretendard Variable",Pretendard,sans-serif;word-break:keep-all}@media(min-width:700px){#vxapp{align-items:center}#vxapp>div{border-radius:22px}}#vxapp h3{margin:0 0 12px;font-size:20px;font-weight:800;letter-spacing:-.03em}#vxapp p,#vxapp li{font-size:16.5px;line-height:1.6}#vxapp p{margin:0 0 10px}#vxapp ol{margin:0 0 14px;padding-left:22px}#vxapp li{margin:7px 0}#vxapp svg{width:20px;height:20px;vertical-align:-4px}#vxapp a.g,#vxapp button{display:block;width:100%;box-sizing:border-box;text-align:center;font:inherit;font-size:16.5px;font-weight:750;min-height:50px;line-height:48px;padding:0;border-radius:12px;cursor:pointer;text-decoration:none;margin-top:8px}#vxapp a.g{background:linear-gradient(180deg,#e9ce8e,#d1aa57);border:1px solid #c19a45;color:#3b2b0d}#vxapp button{background:#fff;border:1px solid #dcd3c1;color:#4b443a}</style><div><h3>'+t+'</h3>'+h+'<button type="button">닫기</button></div>';
  document.body.appendChild(o);var x=function(){o.remove();document.removeEventListener('keydown',k)},k=function(e){if(e.key==='Escape')x()};o.querySelector('button').onclick=x;o.onclick=function(e){if(e.target===o)x()};document.addEventListener('keydown',k);o.querySelector('button').focus()}
var SH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
function go(){
  if(ev){var e=ev;ev=null;e.prompt();if(e.userChoice)e.userChoice.then(function(r){if(r&&r.outcome!=='accepted')ev=null});return}
  if(and&&inapp){pop('크롬에서 열어 주세요','<p>카카오톡이나 네이버 앱 안에서는 설치할 수 없어요.</p><a class="g" href="intent://blackxmathematics.github.io/login#Intent;scheme=https;package=com.android.chrome;end">크롬으로 열기</a>');return}
  if(ios&&inapp){pop('사파리에서 열어 주세요','<p>카카오톡이나 네이버 앱 안에서는 설치할 수 없어요.</p><ol><li>화면의 메뉴에서 <b>Safari로 열기</b>를 눌러요.</li><li>열린 화면에서 <b>휴대폰 앱 설치</b>를 다시 눌러요.</li></ol>');return}
  if(ios){pop('아이폰에 설치하기','<ol><li>사파리의 <b>공유</b> 버튼 '+SH+' 을 눌러요.</li><li><b>홈 화면에 추가</b>를 눌러요.</li><li>오른쪽 위 <b>추가</b>를 누르면 끝나요.</li></ol><p>공유 버튼이 안 보이면 메뉴(⋯) 안에 있어요.</p>');return}
  if(and){pop('휴대폰에 설치하기','<ol><li>크롬 오른쪽 위 <b>점 세 개(⋮)</b>를 눌러요.</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러요.</li><li><b>설치</b>를 누르면 끝나요.</li></ol><p>이미 설치했다면 홈 화면에서 VX 아이콘을 찾아 주세요.</p>');return}
  pop('휴대폰에서 눌러 주세요','<p>휴대폰으로 아래 주소를 열고 <b>휴대폰 앱 설치</b>를 눌러 주세요.</p><p><b>blackxmathematics.github.io</b></p>')}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-app]');if(b){e.preventDefault();go()}});
if(alone){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hide);else hide()}
})();
