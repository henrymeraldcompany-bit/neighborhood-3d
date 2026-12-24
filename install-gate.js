// Two entry choices: native Android APK and browser access for iOS.
// The Android wrapper appends its own user-agent marker to its WebView.
const gate=document.getElementById('install-screen');
const viewer=document.getElementById('viewer');
const webButton=document.getElementById('continue-web');
const nativeAndroid=/\bPalmCourtAndroid\/1\.0\b/.test(navigator.userAgent);
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: window-controls-overlay)').matches;
const legacyPages=location.hostname==='henrymeraldcompany-bit.github.io'&&location.pathname.startsWith('/neighborhood-3d/');
let started=false;
function start(){
 if(started)return;
 started=true;gate.hidden=true;viewer.hidden=false;
 import('./app.js').catch(error=>{
  const span=document.querySelector('#loader span');
  if(span)span.textContent='Could not load the 3D scene. Check your connection and reopen Palm Court.';
  console.error(error);
 });
}
webButton.addEventListener('click',start);
window.addEventListener('beforeinstallprompt',event=>event.preventDefault());
if(nativeAndroid||standalone()||legacyPages)start();
window.addEventListener('pageshow',()=>{if(nativeAndroid||standalone()||legacyPages)start()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Palm Court service worker:',error));
