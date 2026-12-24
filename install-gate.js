// A UI gate, not a server-side security barrier: ordinary browser tabs never
// start the viewer. Only a running standalone PWA can enter its scene.
const gate=document.getElementById('install-screen');
const viewer=document.getElementById('viewer');
const button=document.getElementById('install-button');
const instructions=document.getElementById('install-instructions');
const platform=document.getElementById('install-platform');
const status=document.getElementById('install-status');
let promptEvent=null,started=false;
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: window-controls-overlay)').matches;
// Preserve the original GitHub Pages benchmark during the Vercel migration.
// The gate is enforced on the new Vercel origin and all other hosts.
const legacyPages=location.hostname==='henrymeraldcompany-bit.github.io'&&location.pathname.startsWith('/neighborhood-3d/');
function guide(){
 instructions.hidden=false;
 if(ios){
  platform.textContent='On iPhone or iPad';
  instructions.textContent='Open this link in Safari, tap Share, choose Add to Home Screen, then tap Add. Launch Palm Court from its Home Screen icon. If it is already installed, open the icon directly.';
 }else{
  platform.textContent='On Android or desktop';
  instructions.textContent='Open the browser menu and choose Install app or Add to Home screen, if offered. Then launch Palm Court from its app icon. If it is already installed, open the existing app icon. If installation is unavailable, use a supported browser such as Chrome.';
 }
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();promptEvent=event;
 status.textContent='Your browser is ready to install Palm Court.';
});
window.addEventListener('appinstalled',()=>{
 promptEvent=null;status.textContent='Palm Court has been installed. Open it from your Home Screen or app list.';
 button.textContent='Open from Home Screen';
 guide();
});
button.addEventListener('click',async()=>{
 if(promptEvent){
  const event=promptEvent;promptEvent=null;
  try{
   await event.prompt();
   const choice=await event.userChoice;
   if(choice.outcome==='accepted'){
    status.textContent='Installation accepted. Launch Palm Court from its app icon.';
    button.textContent='Open from Home Screen';
   }else status.textContent='Installation was cancelled. You can install again from your browser menu.';
  }catch{status.textContent='Your browser requires manual installation.';}
 }
 guide();
});
function start(){
 if(started)return;
 started=true;gate.hidden=true;viewer.hidden=false;
 import('./app.js').catch(e=>{document.querySelector('#loader span').textContent='This scene needs WebGL 2. Use a browser or installed app with graphics acceleration.';console.error(e)});
}
function checkMode(){if(isStandalone()||legacyPages)start();}
checkMode();
if(!started){
 platform.textContent=ios?'iPhone & iPad · Safari Home Screen':'Android · Installable web app';
 if(ios)guide();
}
for(const mode of ['standalone','fullscreen','window-controls-overlay'])matchMedia('(display-mode: '+mode+')').addEventListener?.('change',checkMode);
window.addEventListener('pageshow',checkMode);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Palm Court service worker:',error));
