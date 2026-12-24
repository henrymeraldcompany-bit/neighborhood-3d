// Browser-controlled PWA install and launch. The gate is not access control.
const gate=document.getElementById('install-screen');
const viewer=document.getElementById('viewer');
const button=document.getElementById('install-button');
const label=document.getElementById('install-label');
const instructions=document.getElementById('install-instructions');
const status=document.getElementById('install-status');
const installedLink=document.getElementById('installed-link');
const continueWeb=document.getElementById('continue-web');
const reinstall=document.getElementById('reinstall-link');
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const android=/Android/i.test(navigator.userAgent);
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: window-controls-overlay)').matches;
const legacyAndroid=/\bPalmCourtAndroid\/1\.0\b/.test(navigator.userAgent);
const legacyPages=location.hostname==='henrymeraldcompany-bit.github.io'&&location.pathname.startsWith('/neighborhood-3d/');
const installKey='palm-court-installed-v2';
const launchFlag=new URL(location.href).searchParams.get('pwa-open');
let promptEvent=null,started=false,installed=false,busy=false,confirmed=false,attempted=!!launchFlag;
function remember(value){
 try {if(value)localStorage.setItem(installKey,String(Date.now()));else localStorage.removeItem(installKey)}catch{}
}
function recentInstall(){
 try {const t=Number(localStorage.getItem(installKey));return t>0&&Date.now()-t<7*864e5}catch{return false}
}
function clearMessage(){instructions.hidden=true;status.textContent='';reinstall.hidden=true;}
function message(text){instructions.textContent=text;instructions.hidden=false;}
function render(){
 label.textContent=installed?'Open App':'Install App';
 button.disabled=busy;
 installedLink.hidden=installed||!!promptEvent||!ios||instructions.hidden;
}
function setInstalled(value,verified=false){
 installed=value;confirmed=value&&verified;
 if(verified||!value)remember(value);
 clearMessage();render();
}
function manualInstall(){
 if(ios){message('Share → Add to Home Screen → Add.');render();}
 else if(android)message('Open in Chrome, then use Install app from its menu.');
 else message('Use your browser’s Install app option.');
}
function manualOpen(){
 message('Open Palm Court from your Home Screen or app list.');
 reinstall.hidden=false;
}
function launch(manual=false){
 if(isStandalone()){start();return}
 if(!installed)return;
 if(!manual&&attempted)return;
 attempted=true;
 // Browser/OS may capture the in-scope navigation. If it stays in a browser
 // the query marker prevents a redirect loop and the gate remains active.
 const url=new URL(location.href);url.searchParams.set('pwa-open',manual?'manual':'auto');
 if(url.href===location.href){if(manual)manualOpen();return}
 if(manual)location.assign(url.href);else location.replace(url.href);
}
function confirmInstallation(){
 setInstalled(true,true);promptEvent=null;render();
 if(!started&&!attempted)launch();
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();promptEvent=event;busy=false;
 // A fresh native prompt is stronger evidence than a stored install hint.
 setInstalled(false);render();
});
window.addEventListener('appinstalled',confirmInstallation);
button.addEventListener('click',async()=>{
 if(busy)return;
 if(installed){launch(true);return}
 clearMessage();
 if(typeof navigator.install==='function'){
  busy=true;render();
  try{await navigator.install();confirmInstallation();return;}
  catch(error){if(error?.name==='AbortError'){status.textContent='Installation cancelled.';return;} if(!promptEvent)manualInstall();}
  finally{busy=false;render()}
 }
 if(promptEvent){
  const event=promptEvent;promptEvent=null;busy=true;render();
  try{
   await event.prompt();
   const choice=await event.userChoice;
   if(choice.outcome==='accepted'){confirmInstallation();}
   else{status.textContent='Installation cancelled.';}
  }catch{manualInstall()}
  finally{busy=false;render()}
 }else if(!installed&&!instructions.hidden){return}
 else if(!installed)manualInstall();
});
continueWeb.addEventListener('click',()=>start());
installedLink.addEventListener('click',()=>{setInstalled(true);launch(true)});
reinstall.addEventListener('click',()=>{setInstalled(false);manualInstall()});
function start(){
 if(started)return;
 started=true;gate.hidden=true;viewer.hidden=false;
 if(!legacyPages&&isStandalone())remember(true);
 import('./app.js').catch(error=>{
  const span=document.querySelector('#loader span');
  if(span)span.textContent='Could not load the 3D scene. Check your connection and reopen Palm Court.';
  console.error(error);
 });
}
async function detect(){
 if(started)return;
 if(isStandalone()||legacyPages||legacyAndroid){start();return}
 if(promptEvent)return;
 if(typeof navigator.getInstalledRelatedApps==='function'){
  try{
   const apps=await navigator.getInstalledRelatedApps();
   if(promptEvent||started)return;
   if(apps.some(app=>app.platform==='webapp')){
    setInstalled(true,true);
    if(launchFlag==='manual')manualOpen();else if(!attempted)launch();
    return;
   }
  }catch{}
 }
 // This hint is only ever written on this origin after a confirmed prompt
 // or a standalone launch. It is not a system-wide installed-app detector.
 if(!promptEvent&&recentInstall()){
  setInstalled(true);
  if(launchFlag==='manual')manualOpen();else if(!attempted)launch();
 }else if(launchFlag==='manual'&&!promptEvent){setInstalled(true);manualOpen();}
}
render();detect();
for(const mode of ['standalone','window-controls-overlay'])matchMedia('(display-mode: '+mode+')').addEventListener?.('change',()=>{if(isStandalone())start()});
window.addEventListener('pageshow',detect);
window.addEventListener('focus',detect);
window.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')detect()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Palm Court service worker:',error));
