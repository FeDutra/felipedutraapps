import type {VerboBook} from './verbo';

type ReadResult={owner:string;contextId:string;book:VerboBook};
type Receipt={owner:string;contextId:string;stamp:string};
type Pending={requestId:string;expectedStamp:string;book:VerboBook};
type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
/** Personal ARCA uses the authenticated canonical API, never the operator's UID path. */
export async function connectPersonalVerboArca(input:{
 owner:string;actorId:string;context:string;scope:string;local:VerboBook;remote:VerboBook|null;
 request:(input:Record<string,unknown>)=>Promise<ReadResult|Receipt>;
 reconcile:(local:VerboBook,remote:VerboBook|null,marker:string|null)=>VerboBook;
 normalize:(book:VerboBook)=>Promise<VerboBook>;
 onRemote:(book:VerboBook)=>void;onStatus:(text:string)=>void;
 storage?:StorageLike;isVisible?:()=>boolean;pollMs?:number;debounceMs?:number;
 events?:Pick<Window,'addEventListener'|'removeEventListener'>;
}){
 const storage=input.storage||localStorage,events=input.events||window;
 const markerKey=input.scope+':arca-stamp',pendingKey=input.scope+':arca-pending:'+input.actorId;
 const initial=input.reconcile(input.local,input.remote,storage.getItem(markerKey));
 let base=input.remote?.stamp||'',desired=initial,stopped=false,running=false,reading=false,conflict=false,epoch=0;
 let timer:ReturnType<typeof setTimeout>|undefined;
 let pending:Pending|null=null;
 try{const raw=storage.getItem(pendingKey);if(raw){const parsed=JSON.parse(raw);if(typeof parsed.requestId==='string'&&typeof parsed.expectedStamp==='string'&&parsed.book?.stamp)pending=parsed;}}catch{input.onStatus('pedido de sincronização inválido · cópia local preservada');conflict=true;}
 function mark(stamp:string){storage.setItem(markerKey,stamp);}
 function status(message:string){if(!stopped)input.onStatus(message);}
 if(input.remote&&initial.stamp===input.remote.stamp){mark(initial.stamp);status('salvo na ARCA');}
 else status('acervo conectado · sincronização pendente');
 async function flush():Promise<void>{
  if(stopped||running||conflict||(!pending&&(!desired.stamp||desired.stamp===base)))return;
  running=true;status('sincronizando com a ARCA…');
  const writing=desired;let completed=false;
  try{
   if(!pending){const normalized=await input.normalize(writing);if(stopped)return;if(new TextEncoder().encode(JSON.stringify(normalized)).length>850000)throw Error('acervo excede limite · cópia local preservada');pending={requestId:crypto.randomUUID(),expectedStamp:base,book:normalized};storage.setItem(pendingKey,JSON.stringify(pending));}
   const operation=pending;
   const receipt=await input.request({action:'saveBook',contextId:input.context,requestId:operation.requestId,expectedStamp:operation.expectedStamp,book:operation.book}) as Receipt;
   if(stopped)return;
   if(receipt.owner!==input.owner||receipt.contextId!==input.context||receipt.stamp!==operation.book.stamp)throw Error('recibo de outro acervo · cópia local preservada');
   base=receipt.stamp;epoch++;mark(base);pending=null;storage.removeItem(pendingKey);completed=true;
   if(desired.stamp===base){desired=operation.book;input.onRemote(operation.book);status('salvo na ARCA');}
   else status('alterações locais · sincronização pendente');
  }catch(error){
   if(stopped)return;
   const code=(error as Error&{status?:number}).status;if(code===409||code===403)conflict=true;
   status((error instanceof Error?error.message:String(error))+' · cópia local preservada');
  }finally{
   running=false;
   if(!stopped&&!conflict&&((completed&&desired.stamp!==base)||desired.stamp!==writing.stamp)){if(timer)clearTimeout(timer);timer=setTimeout(()=>void flush(),input.debounceMs??900);}
  }
 }
 async function refresh():Promise<void>{
  if(stopped||reading||running||conflict||(input.isVisible?!input.isVisible():document.hidden))return;
  reading=true;const started=epoch;
  try{
   const read=await input.request({action:'read',contextId:input.context}) as ReadResult;
   if(stopped||started!==epoch)return;
   if(read.owner!==input.owner||read.contextId!==input.context)throw Error('acervo de outra titularidade');
   const incoming=read.book;if(incoming.stamp===base)return;
   if(desired.stamp!==base||pending){conflict=true;status('conflito com a ARCA · cópia local preservada');return;}
   base=incoming.stamp;desired=incoming;epoch++;mark(base);input.onRemote(incoming);status('salvo na ARCA');
  }catch(error){status((error instanceof Error?error.message:String(error))+' · cópia local preservada');}
  finally{reading=false;}
 }
 const retry=()=>void flush(),visible=()=>{void refresh();};
 events.addEventListener('online',retry);events.addEventListener('visibilitychange',visible);
 const interval=setInterval(()=>{if(stopped)return;if(input.isVisible?!input.isVisible():document.hidden)return;if(pending)void flush();else void refresh();},input.pollMs??10000);
 return {initial,push(next:VerboBook){if(stopped)return;desired=next;epoch++;if(timer)clearTimeout(timer);timer=setTimeout(()=>void flush(),input.debounceMs??900);},flush,refresh,dispose(){stopped=true;if(timer)clearTimeout(timer);clearInterval(interval);events.removeEventListener('online',retry);events.removeEventListener('visibilitychange',visible);}};
}
