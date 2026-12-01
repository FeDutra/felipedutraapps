// Executed on stdin inside the existing Postiz container. Read-only Meta calls;
// the OAuth token never leaves the process. No paging URLs or raw errors returned.
const {PrismaClient}=require('@prisma/client');const db=new PrismaClient();
(async()=>{
 const handle=process.argv[2],days=Number(process.argv[3]);if(!/^[a-z0-9_.]{1,60}$/i.test(handle)||![7,28].includes(days))throw Error('invalid scope');
 const c=await db.integration.findFirst({where:{profile:handle,disabled:false},select:{token:true,internalId:true}});if(!c)throw Error('not connected');
 const token=c.token.split('___')[0],issues=[];
 async function read(route,label){try{const r=await fetch('https://graph.instagram.com/v25.0/'+route,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});const j=await r.json();if(!r.ok||j.error){issues.push({metric:label,status:r.status,code:j.error?.code});return null;}return j;}catch{issues.push({metric:label,status:504});return null;}}
 const identity=await read('me?fields=user_id,username,followers_count,media_count','identity');if(identity?.username!==handle)throw Error('identity mismatch');
 const id=identity.user_id||c.internalId,until=Math.floor(Date.now()/1000),since=until-days*86400,period='&since='+since+'&until='+until;
 const [totals,daily,demo,media]=await Promise.all([
 read(id+'/insights?metric=reach,views,likes,comments,saves,shares,total_interactions&period=day&metric_type=total_value'+period,'totals'),
 read(id+'/insights?metric=reach&period=day'+period,'dailyReach'),
 read(id+'/insights?metric=follower_demographics&period=lifetime&metric_type=total_value&breakdown=age,gender&timeframe=last_30_days','demographics'),
 read(id+'/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count,thumbnail_url,media_url&limit=50','media')]);
 const clean=(v,label)=>{if(typeof v!=='number'||!Number.isFinite(v))return null;if(v<0){issues.push({metric:label,status:'negative-value'});return null;}return v;};
 const metrics=Object.fromEntries((totals?.data||[]).map(m=>[m.name,clean(m.total_value?.value,m.name)]));
 const posts=[];for(let n=0;n<(media?.data||[]).length;n+=3){posts.push(...await Promise.all(media.data.slice(n,n+3).map(async m=>{const insights=await read(m.id+'/insights?metric=views,reach,saved,likes,comments,shares','media:'+m.id);return {id:m.id,caption:m.caption||'',type:m.media_type,url:m.permalink,timestamp:m.timestamp,thumbnail:m.thumbnail_url||(m.media_type!=='VIDEO'?m.media_url:null),likes:clean(m.like_count,'likes'),comments:clean(m.comments_count,'comments'),metrics:Object.fromEntries((insights?.data||[]).map(x=>[x.name,clean(x.values?.[0]?.value,x.name)]))};})));}
 console.log(JSON.stringify({schema:'pulso.performance.v1',source:'Meta Instagram Graph v25.0',account:handle,observedAt:new Date().toISOString(),period:{since:new Date(since*1000).toISOString(),until:new Date(until*1000).toISOString(),days},identity:{followers:identity.followers_count,posts:identity.media_count},metrics,dailyReach:(daily?.data?.[0]?.values||[]).map(v=>({at:v.end_time,value:clean(v.value,'dailyReach')})),demographics:demo?.data?.[0]?.total_value?.breakdowns?.[0]||null,posts,coverage:{limit:50,hasMore:!!media?.paging?.next,ranking:'lifetime-of-returned-media'},issues}));
})().catch(()=>{console.error('leitura Meta indisponível ou identidade não confirmada');process.exitCode=1}).finally(()=>db.$disconnect());
