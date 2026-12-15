/* Screen-space controls and dialogue. World movement and collision stay in game.js. */
window.XBMobileUI=(()=>{
 const mobile=()=>innerWidth<=700||matchMedia('(pointer:coarse)').matches;
 let pointer=null,dpad=null,setDirection=()=>{},pages=[],pageText=null;
 function clearTouch(){const old=pointer;pointer=null;if(old!==null&&dpad?.hasPointerCapture?.(old))try{dpad.releasePointerCapture(old)}catch{}setDirection(null);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('active'))}
 function startFullscreen(){const n=navigator,ipad=/iPad/.test(n.userAgent)||(n.platform==='MacIntel'&&n.maxTouchPoints>1);if(ipad&&!document.fullscreenElement&&document.documentElement.requestFullscreen)try{document.documentElement.requestFullscreen().catch(()=>{})}catch{}}
 function directionAt(e){const b=dpad.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return null;const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-dir]');if(hit)return hit.dataset.dir;const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up'}
 function install(direction,activity){setDirection=direction;dpad=document.querySelector('.dpad');
  const apply=e=>{const dir=directionAt(e);setDirection(dir);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.toggle('active',b.dataset.dir===dir))};
  dpad.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();activity();pointer=e.pointerId;try{dpad.setPointerCapture(e.pointerId)}catch{}apply(e)});
  dpad.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();apply(e)}});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])dpad.addEventListener(event,e=>{if(e.pointerId===pointer)clearTouch()});
  for(const el of [dpad,document.getElementById('touchAction'),document.getElementById('game')])for(const event of ['contextmenu','selectstart','dragstart'])el.addEventListener(event,e=>e.preventDefault());
  document.getElementById('fullscreenToggle').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.getElementById('fullscreenToggle').hidden=true}};
  document.getElementById('fullscreenToggle').hidden=!document.documentElement.requestFullscreen;
 }
 function paginate(text,node){
  // Read the active CSS layout, independently of camera and intro preferences.
  node.style.removeProperty('font-size');
  const touch=getComputedStyle(node).getPropertyValue('--touch-dialogue').trim()==='1';
  // Item receipts used a blank paragraph between their two lines.
  text=text.replace(/\r?\n(?:[ \t]*\r?\n)+/g,'\n');
  const chars=Array.from(text),out=[];if(touch)node.style.fontSize='14px';node.textContent=text;if(node.scrollHeight>node.clientHeight){node.style.fontSize='13px'}
  let offset=0;while(offset<chars.length){let lo=1,hi=chars.length-offset,fit=0;while(lo<=hi){const mid=(lo+hi)>>1;node.textContent=chars.slice(offset,offset+mid).join('');if(node.scrollHeight<=node.clientHeight+1){fit=mid;lo=mid+1}else hi=mid-1}fit=Math.max(1,fit);let end=offset+fit;
   // Keep Japanese closing punctuation with the preceding phrase where possible.
   if(end<chars.length&&/[、。！？）」』】]/u.test(chars[end])&&fit>1)end--;
   if(end<chars.length&&/[（「『【]/u.test(chars[end-1])&&end>offset+1)end--;
   out.push(chars.slice(offset,end).join(''));offset=end;
  }return out.length?out:[''];
 }
 function label(){const b=document.getElementById('next');if(b)b.textContent=pages.length?'続き ▸':'次へ ▸'}
 function showDialogue(text){pageText=document.querySelector('#overlay.dialogue .dialogue-text');if(!pageText)return;pages=paginate(text,pageText);pageText.textContent=pages.shift();window.XBTextAudio?.start(pageText,pageText.textContent);label()}
 function advanceDialogue(){if(window.XBTextAudio?.finish())return true;if(!pageText?.isConnected||!pages.length)return false;pageText.textContent=pages.shift();window.XBTextAudio?.start(pageText,pageText.textContent);label();return true}
 function reflow(){if(pageText?.isConnected)showDialogue((pageText.dataset.fullText||pageText.textContent)+pages.join(''))}
 addEventListener('resize',reflow);
 addEventListener('blur',clearTouch);addEventListener('pagehide',clearTouch);
 return {mobile,install,clearTouch,startFullscreen,showDialogue,advanceDialogue,paginate};
})();
