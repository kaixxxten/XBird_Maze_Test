/* Screen-space controls and dialogue. World movement and collision stay in game.js. */
window.XBMobileUI=(()=>{
 const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const touchDevice=appleTouch||matchMedia('(pointer:coarse)').matches;
 const landscape=matchMedia('(orientation:landscape)');
 const rotateNeeded=()=>touchDevice&&landscape.matches;
 const mobile=()=>innerWidth<=700||matchMedia('(pointer:coarse)').matches;
 let pointer=null,dpad=null,setDirection=()=>{},pages=[],pageText=null;
 function clearTouch(){const old=pointer;pointer=null;if(old!==null&&dpad?.hasPointerCapture?.(old))try{dpad.releasePointerCapture(old)}catch{}setDirection(null);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('active'))}
 function pseudo(on){
  document.body.classList.toggle('pseudo-fullscreen',on);
  document.getElementById('fullscreenToggle').setAttribute('aria-pressed',String(on));
  dispatchEvent(new Event('resize'));
 }
 function startFullscreen(fromRecord=false){
  if(appleTouch){if(!fromRecord)pseudo(true);return}
  if(/Android/i.test(navigator.userAgent)&&!document.fullscreenElement){
   try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch{}
  }
 }
 function directionAt(e){const b=dpad.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return null;const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-dir]');if(hit)return hit.dataset.dir;const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up'}
 function install(direction,activity){setDirection=direction;dpad=document.querySelector('.dpad');
  const apply=e=>{const dir=directionAt(e);setDirection(dir);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.toggle('active',b.dataset.dir===dir))};
  dpad.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();activity();pointer=e.pointerId;try{dpad.setPointerCapture(e.pointerId)}catch{}apply(e)});
  dpad.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();apply(e)}});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])dpad.addEventListener(event,e=>{if(e.pointerId===pointer)clearTouch()});
  for(const el of [dpad,document.getElementById('touchAction'),document.getElementById('game')])for(const event of ['contextmenu','selectstart','dragstart'])el.addEventListener(event,e=>e.preventDefault());
  const toggle=document.getElementById('fullscreenToggle');
  toggle.hidden=!appleTouch&&!document.documentElement.requestFullscreen;
  toggle.onclick=async()=>{
   if(appleTouch){pseudo(!document.body.classList.contains('pseudo-fullscreen'));return}
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
  };
  document.body.classList.toggle('touch-device',touchDevice);
  if(appleTouch){
   const editable=target=>target?.closest?.('input,textarea,[contenteditable="true"]');
   const shell=document.querySelector('.shell');
   for(const event of ['selectstart','contextmenu','dragstart']){
    shell.addEventListener(event,e=>{if(!editable(e.target))e.preventDefault()});
   }
   const playSurface=document.getElementById('game');
   for(const target of [playSurface,dpad]){
    target.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
   }
   for(const target of [playSurface,dpad,document.getElementById('touchAction')]){
    for(const event of ['gesturestart','gesturechange','dblclick']){
     target.addEventListener(event,e=>e.preventDefault(),{passive:false});
    }
    target.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
   }
  }
  const notice=document.createElement('div');notice.className='rotate-notice';
  notice.textContent='端末を縦向きにしてプレイしてください。';document.body.append(notice);
  const rotate=()=>{notice.hidden=!rotateNeeded();clearTouch();document.querySelector('.shell').inert=rotateNeeded()};
  landscape.addEventListener('change',rotate);rotate();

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
 return {mobile,rotateNeeded,install,clearTouch,startFullscreen,showDialogue,advanceDialogue,paginate};
})();
