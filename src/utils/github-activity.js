const OWNER = 'SolarisPKN';
const API = 'https://api.github.com';
const headers = {Accept:'application/vnd.github+json','User-Agent':'SolarisPKN-Labs','X-GitHub-Api-Version':'2022-11-28'};
const safeRepo = /^[A-Za-z0-9_.-]{1,100}$/;
const safeSha = /^[0-9a-f]{40}$/i;
export async function fetchGithubActivity(fetcher = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),8000);
  async function get(path) {
    const response = await fetcher(API+path,{headers,signal:controller.signal});
    if(!response.ok) throw new Error('GitHub upstream '+response.status);
    return response.json();
  }
  try {
    const repos = await get('/users/'+OWNER+'/repos?type=owner&sort=pushed&direction=desc&per_page=30');
    if(!Array.isArray(repos)) throw new Error('Unexpected repository response');
    const selected = repos.filter(r=>r && r.private===false && !r.fork && !r.archived && r.owner?.login?.toLowerCase()===OWNER.toLowerCase() && safeRepo.test(r.name)).slice(0,5);
    const responses = await Promise.allSettled(selected.map(async r=>{
      const commits = await get('/repos/'+OWNER+'/'+encodeURIComponent(r.name)+'/commits?per_page=4');
      if(!Array.isArray(commits)) throw new Error('Unexpected commit response');
      return commits.flatMap(c=>{
        const date=c.commit?.committer?.date;
        const message=c.commit?.message?.split(/\r?\n/)[0]?.trim();
        if(!safeSha.test(c.sha)||!message||!Number.isFinite(Date.parse(date)))return [];
        return [{repo:r.name,sha:c.sha,message:message.slice(0,180),date:new Date(date).toISOString(),url:'https://github.com/'+OWNER+'/'+r.name+'/commit/'+c.sha}];
      });
    }));
    const good=responses.filter(x=>x.status==='fulfilled');
    if(selected.length&&!good.length)throw new Error('No commit responses');
    const unique=new Map(good.flatMap(x=>x.value).map(c=>[c.repo+'/'+c.sha,c]));
    return {ok:true,checkedAt:new Date().toISOString(),partial:good.length!==selected.length,commits:[...unique.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,12)};
  } finally {clearTimeout(timer);}
}
export async function githubActivityResponse(request, cache, fetcher = fetch) {
  if(request.method!=='GET')return new Response('Method not allowed',{status:405,headers:{Allow:'GET'}});
  const key=new Request(new URL('/api/github-activity',request.url).href);
  const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  let old=null;
  try{const hit=await cache?.match(key);if(hit)old=await hit.json();}catch{}
  const age=old?Date.now()-Date.parse(old.checkedAt):Infinity;
  if(old?.ok && age<15*60*1000)return response({...old,cached:true});
  try{
    const data=await fetchGithubActivity(fetcher);
    try{await cache?.put(key,Response.json(data,{headers:{'Cache-Control':'public, max-age=86400'}}));}catch{}
    return response(data);
  }catch{
    if(old?.ok && age<24*60*60*1000)return response({...old,cached:true,stale:true});
    return response({ok:false},503);
  }
}
