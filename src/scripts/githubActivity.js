// One same-origin fetch per Astro page visit; no credentials in the browser.
export function initGithubActivity() {
  const host=document.querySelector('[data-github-activity]');
  if(!host)return ()=>{};
  const ui=JSON.parse(host.dataset.ui||'{}');
  const grid=host.querySelector('[data-activity-grid]');
  const status=host.querySelector('[data-activity-status]');
  const retry=host.querySelector('[data-activity-retry]');
  const controller=new AbortController();
  const locale=host.dataset.lang==='en'?'en':'es';
  const dateFormat=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});
  let loading=false;
  const make=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
  async function load(){
    if(loading)return;
    loading=true;retry.hidden=true;status.textContent=ui.loading;host.setAttribute('aria-busy','true');
    try{
      const res=await fetch('/api/github-activity',{signal:controller.signal,cache:'no-store'});
      if(!res.ok)throw Error('GitHub unavailable');
      const data=await res.json();
      if(!data.ok||!Array.isArray(data.commits))throw Error('Invalid activity response');
      if(controller.signal.aborted)return;
      grid.replaceChildren();
      for(const item of data.commits){
        if(!/^https:\/\/github\.com\/SolarisPKN\/[\w.-]+\/commit\/[0-9a-f]{40}$/i.test(item.url)||!Number.isFinite(Date.parse(item.date)))continue;
        const a=make('a','','github-commit-card');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
        const repo=make('strong',item.repo);const message=make('span',item.message);
        const time=make('time',dateFormat.format(new Date(item.date)));time.dateTime=item.date;
        a.append(repo,message,time);grid.append(a);
      }
      status.textContent=grid.childElementCount?ui.updated+': '+dateFormat.format(new Date(data.checkedAt))+(data.stale?' · '+ui.stale:data.cached?' · '+ui.cached:'')+(data.partial?' · '+ui.partial:''):ui.empty;
    }catch(e){if(!controller.signal.aborted){status.textContent=ui.error;retry.hidden=false;}}
    finally{loading=false;host.removeAttribute('aria-busy');}
  }
  retry.addEventListener('click',load,{signal:controller.signal});
  void load();return ()=>controller.abort();
}
