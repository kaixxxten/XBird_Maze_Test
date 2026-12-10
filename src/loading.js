/* Work stages report completed work, never a timer. */
window.XBLoading=(()=>{
 const box=document.getElementById('loadingScreen'),bar=document.getElementById('loadingProgress'),percent=document.getElementById('loadingPercent'),detail=document.getElementById('loadingDetail');let value=0,token=0,failed=false,history=[];
 const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 function progress(n,text){if(failed)return;value=Math.max(value,Math.min(100,n));percent.textContent='';bar.parentElement.hidden=true;bar.style.width=value+'%';box.querySelector('[role="progressbar"]').setAttribute('aria-valuenow',String(Math.floor(value)));if(text)detail.textContent=text;history.push({at:performance.now(),percent:value,detail:detail.textContent});if(history.length>300)history.shift()}
 function begin(text='設定を読み込み中'){token++;value=0;failed=false;box.hidden=false;box.classList.remove('loaded');document.getElementById('loadingRetry').hidden=true;box.setAttribute('aria-busy','true');progress(0,text);return token}
 async function finish(){const mine=token;progress(100,'準備完了');box.setAttribute('aria-busy','false');await paint();if(mine!==token)return;box.classList.add('loaded');setTimeout(()=>{if(mine===token)box.hidden=true},220)}
 function fail(message,retry=null){failed=true;box.hidden=false;box.classList.remove('loaded');detail.textContent=message;box.setAttribute('aria-busy','false');const button=document.getElementById('loadingRetry');button.hidden=!retry;button.onclick=retry}
 async function retry(task,label='読み込み中…'){for(;;){try{return await task()}catch(error){console.error(error);await new Promise(resolve=>fail('読み込みに失敗しました。',resolve));begin(label)}}}
 begin();return {begin,progress,finish,fail,paint,retry,snapshot:()=>({percent:value,visible:!box.hidden,history:history.slice()})};
})();
