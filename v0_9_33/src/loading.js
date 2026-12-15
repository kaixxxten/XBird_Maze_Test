/* Work stages report completed work, never a timer. */
window.XBLoading=(()=>{
 const box=document.getElementById('loadingScreen'),bar=document.getElementById('loadingProgress'),percent=document.getElementById('loadingPercent'),detail=document.getElementById('loadingDetail');let value=0,token=0,failed=false,history=[];
 let booting=true,deadline=null,stage='BOOT';
 function armDeadline(){clearTimeout(deadline);if(booting&&!document.hidden)deadline=setTimeout(()=>{if(booting&&!document.hidden)fail('読み込みが完了しませんでした。通信状態とブラウザを確認し、再読み込みしてください。',()=>location.reload())},120000)}
 const bootError=e=>{if(booting&&!failed)fail('起動中にエラーが発生しました。'+String(e.message||e.reason?.message||'ブラウザで設定を読み込めませんでした。').slice(0,160),()=>location.reload())};
 addEventListener('error',bootError);addEventListener('unhandledrejection',bootError);
 document.addEventListener('visibilitychange',armDeadline);
 const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 function progress(n,text){if(failed)return;value=Math.max(value,Math.min(100,n));percent.textContent='';bar.parentElement.hidden=true;bar.style.width=value+'%';box.querySelector('[role="progressbar"]').setAttribute('aria-valuenow',String(Math.floor(value)));if(text)detail.textContent=text;stage=n<15?'CONFIG':n<82?'ASSET':'INIT';history.push({at:performance.now(),percent:value,detail:detail.textContent});if(history.length>300)history.shift()}
 function begin(text='設定を読み込み中'){token++;value=0;failed=false;box.hidden=false;box.classList.remove('loaded');document.getElementById('loadingRetry').hidden=true;box.setAttribute('aria-busy','true');progress(0,text);return token}
 async function finish(){booting=false;clearTimeout(deadline);const mine=token;progress(100,'準備完了');box.setAttribute('aria-busy','false');await paint();if(mine!==token)return;box.classList.add('loaded');setTimeout(()=>{if(mine===token)box.hidden=true},220)}
 function fail(message,retry=null){failed=true;box.hidden=false;box.classList.remove('loaded');detail.textContent='['+stage+'_ERROR] '+String(message).replace(/\S+/g,word=>/^(?:[A-Za-z]:|file:|https?:)/.test(word)?'[resource]':word).slice(0,200);box.setAttribute('aria-busy','false');const button=document.getElementById('loadingRetry');button.hidden=!retry;button.onclick=retry}
 async function retry(task,label='読み込み中…'){for(;;){try{return await task()}catch(error){console.error(error);await new Promise(resolve=>fail('読み込みに失敗しました。再試行してください。',resolve));begin(label)}}}
 begin();armDeadline();return {begin,progress,finish,fail,paint,retry,snapshot:()=>({percent:value,visible:!box.hidden,history:history.slice()})};
})();
