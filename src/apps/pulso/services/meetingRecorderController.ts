import {storage} from '../../../shared/lib/firebase/client';
import {getDownloadURL,ref as storageRef,uploadBytesResumable} from 'firebase/storage';

export interface MeetingCaptureContext {
  contextId: string;
  areaId?: string | null;
  subareaId?: string | null;
  chatId?: string | null;
  openclawSessionKey?: string | null;
  sessionLabel?: string | null;
  agentId?: string | null;
  assistantName?: string | null;
}

export interface MeetingChunkInfo {
  url: string;
  index: number;
  sessionId: string;
  sizeBytes: number;
  mimeType: string;
}

export interface MeetingCaptureSnapshot {
  status: 'idle'|'recording'|'stopping'|'recoverable'|'uploading'|'pending_delivery'|'completed'|'failed';
  sessionId: string | null;
  context: MeetingCaptureContext | null;
  startedAt: number | null;
  durableBytes: number;
  uploadedChunks: number;
  error: string | null;
}

export interface StopMeetingResult {
  sessionId: string;
  context: MeetingCaptureContext;
  chunks: MeetingChunkInfo[];
  recovered: boolean;
}

type CaptureRecord={
  id:string;
  context:MeetingCaptureContext;
  status:MeetingCaptureSnapshot['status'];
  startedAt:number;
  updatedAt:number;
  mimeType:string;
  nextChunkIndex:number;
  nextPartIndex:number;
  durableBytes:number;
  chunks:MeetingChunkInfo[];
  error?:string|null;
};

type CapturePart={key:string;sessionId:string;chunkIndex:number;partIndex:number;blob:Blob;bytes:number;createdAt:number};

const DB_NAME='pulso:meeting-capture:v2';
const DB_VERSION=1;
const RECORDINGS='recordings';
const PARTS='parts';
const CHUNK_DURATION_MS=5*60*1000;
const SLICE_DURATION_MS=5000;

function request<T>(value:IDBRequest<T>):Promise<T>{return new Promise((resolve,reject)=>{value.onsuccess=()=>resolve(value.result);value.onerror=()=>reject(value.error);});}
function transactionDone(value:IDBTransaction):Promise<void>{return new Promise((resolve,reject)=>{value.oncomplete=()=>resolve();value.onerror=()=>reject(value.error);value.onabort=()=>reject(value.error||Error('indexeddb_aborted'));});}
function errorMessage(error:unknown){return error instanceof Error?error.message:String(error);}
function snapshot(record:CaptureRecord|null,status?:MeetingCaptureSnapshot['status']):MeetingCaptureSnapshot{return record?{status:status||record.status,sessionId:record.id,context:record.context,startedAt:record.startedAt,durableBytes:record.durableBytes,uploadedChunks:record.chunks.length,error:record.error||null}:{status:'idle',sessionId:null,context:null,startedAt:null,durableBytes:0,uploadedChunks:0,error:null};}

class MeetingRecorderController {
  private databasePromise:Promise<IDBDatabase>|null=null;
  private readyPromise:Promise<void>|null=null;
  private record:CaptureRecord|null=null;
  private currentSnapshot:MeetingCaptureSnapshot=snapshot(null);
  private listeners=new Set<()=>void>();
  private stream:MediaStream|null=null;
  private recorder:MediaRecorder|null=null;
  private stopResolver:(()=>void)|null=null;
  private rotationTimer:ReturnType<typeof setTimeout>|null=null;
  private rotation:Promise<void>=Promise.resolve();
  private stopOperation:Promise<StopMeetingResult>|null=null;
  private pendingPartWrites=new Set<Promise<void>>();

  subscribe=(listener:()=>void)=>{this.listeners.add(listener);void this.initialize();return()=>this.listeners.delete(listener);};
  getSnapshot=()=>this.currentSnapshot;
  private emit(){this.currentSnapshot=snapshot(this.record);for(const listener of this.listeners)listener();}
  private async database(){
    if(typeof indexedDB==='undefined')throw Error('Armazenamento durável indisponível neste navegador.');
    if(this.databasePromise)return this.databasePromise;
    this.databasePromise=new Promise((resolve,reject)=>{
      const open=indexedDB.open(DB_NAME,DB_VERSION);
      open.onupgradeneeded=()=>{
        if(!open.result.objectStoreNames.contains(RECORDINGS))open.result.createObjectStore(RECORDINGS,{keyPath:'id'});
        if(!open.result.objectStoreNames.contains(PARTS)){const store=open.result.createObjectStore(PARTS,{keyPath:'key'});store.createIndex('sessionId','sessionId',{unique:false});}
      };
      open.onsuccess=()=>{open.result.onversionchange=()=>open.result.close();resolve(open.result);};
      open.onerror=()=>reject(open.error);
    });
    return this.databasePromise;
  }
  private async initialize(){
    if(this.readyPromise)return this.readyPromise;
    this.readyPromise=(async()=>{
      if(typeof window==='undefined')return;
      const db=await this.database(),tx=db.transaction(RECORDINGS,'readwrite'),store=tx.objectStore(RECORDINGS),records=await request(store.getAll()) as CaptureRecord[];
      const unfinished=records.filter(item=>['recording','stopping','uploading','pending_delivery','recoverable','failed'].includes(item.status)).sort((a,b)=>b.updatedAt-a.updatedAt)[0];
      if(unfinished){
        unfinished.status='recoverable';unfinished.error='A aba anterior foi encerrada. O áudio já gravado pode ser recuperado; a captura não continuou com o navegador fechado.';unfinished.updatedAt=Date.now();store.put(unfinished);this.record=unfinished;
      }
      await transactionDone(tx);this.emit();
    })().catch(error=>{this.currentSnapshot={...snapshot(null),status:'failed',error:errorMessage(error)};for(const listener of this.listeners)listener();});
    return this.readyPromise;
  }
  private async saveRecord(){
    if(!this.record)return;
    this.record.updatedAt=Date.now();const db=await this.database(),tx=db.transaction(RECORDINGS,'readwrite');tx.objectStore(RECORDINGS).put(this.record);await transactionDone(tx);this.emit();
  }
  private async storePart(blob:Blob,chunkIndex:number,partIndex:number){
    if(!this.record)return;
    const part:CapturePart={key:this.record.id+':'+String(chunkIndex).padStart(6,'0')+':'+String(partIndex).padStart(8,'0'),sessionId:this.record.id,chunkIndex,partIndex,blob,bytes:blob.size,createdAt:Date.now()};
    const db=await this.database(),tx=db.transaction([PARTS,RECORDINGS],'readwrite');tx.objectStore(PARTS).add(part);this.record.durableBytes+=blob.size;this.record.updatedAt=Date.now();tx.objectStore(RECORDINGS).put(this.record);await transactionDone(tx);this.emit();
  }
  private async parts(sessionId:string,chunkIndex?:number){
    const db=await this.database(),tx=db.transaction(PARTS,'readonly'),all=await request(tx.objectStore(PARTS).index('sessionId').getAll(sessionId)) as CapturePart[];await transactionDone(tx);
    return all.filter(item=>chunkIndex===undefined||item.chunkIndex===chunkIndex).sort((a,b)=>a.chunkIndex-b.chunkIndex||a.partIndex-b.partIndex);
  }
  private async deleteParts(sessionId:string,chunkIndex:number){
    const rows=await this.parts(sessionId,chunkIndex),db=await this.database(),tx=db.transaction(PARTS,'readwrite');for(const row of rows)tx.objectStore(PARTS).delete(row.key);await transactionDone(tx);
  }
  private supportedMime(){
    for(const mime of ['audio/webm;codecs=opus','audio/webm','audio/mp4'])if(MediaRecorder.isTypeSupported(mime))return mime;
    return '';
  }
  async start(context:MeetingCaptureContext):Promise<{sessionId:string}>{
    await this.initialize();
    if(this.record&&['recording','stopping','uploading','recoverable','failed'].includes(this.record.status))throw Error('Existe uma gravação anterior para recuperar ou concluir.');
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw Error('Gravação de reunião não é suportada neste navegador.');
    const normalized={contextId:String(context.contextId||'general'),areaId:context.areaId||null,subareaId:context.subareaId||null,chatId:context.chatId||null,openclawSessionKey:context.openclawSessionKey||null,sessionLabel:context.sessionLabel||null,agentId:context.agentId||null,assistantName:context.assistantName||null};
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    try{
      try{await navigator.storage?.persist?.();}catch{}
      const id='meeting_'+Date.now()+'_'+crypto.randomUUID().slice(0,8),mimeType=this.supportedMime();
      this.stream=stream;this.record={id,context:normalized,status:'recording',startedAt:Date.now(),updatedAt:Date.now(),mimeType,nextChunkIndex:0,nextPartIndex:0,durableBytes:0,chunks:[]};
      await this.saveRecord();this.startChunk();return {sessionId:id};
    }catch(error){stream.getTracks().forEach(track=>track.stop());this.stream=null;this.record=null;this.emit();throw error;}
  }
  private startChunk(){
    if(!this.record||!this.stream||this.record.status!=='recording')return;
    const chunkIndex=this.record.nextChunkIndex,recorder=new MediaRecorder(this.stream,this.record.mimeType?{mimeType:this.record.mimeType}:undefined);let partIndex=0;
    this.recorder=recorder;this.record.nextPartIndex=0;
    recorder.ondataavailable=event=>{
      if(!event.data.size||!this.record)return;
      const reservedPartIndex=partIndex++;
      // Track only the durable write. Recovery runs after removing it from the
      // set, otherwise abortCapture would await the rejected write itself.
      const write=this.storePart(event.data,chunkIndex,reservedPartIndex);
      this.pendingPartWrites.add(write);
      void write.then(()=>this.pendingPartWrites.delete(write),error=>{this.pendingPartWrites.delete(write);void this.abortCapture(error);});
    };
    recorder.onstop=()=>{const resolve=this.stopResolver;this.stopResolver=null;resolve?.();};
    recorder.onerror=event=>void this.fail((event as Event&{error?:DOMException}).error||Error('Falha na captura de áudio.'));
    recorder.start(SLICE_DURATION_MS);
    this.rotationTimer=setTimeout(()=>this.queueRotation(false),CHUNK_DURATION_MS);
  }
  private queueRotation(final:boolean){
    if(this.rotationTimer){clearTimeout(this.rotationTimer);this.rotationTimer=null;}
    this.rotation=this.rotation.catch(()=>undefined).then(async()=>{
      const record=this.record;if(!record)throw Error('Gravação ausente.');const index=record.nextChunkIndex;
      await this.stopCurrentRecorder();
      await Promise.all([...this.pendingPartWrites]);
      record.nextChunkIndex=index+1;record.nextPartIndex=0;
      // Reopen the recorder before any network wait. A slow upload cannot make
      // a hole in the microphone timeline.
      if(!final&&record.status==='recording')this.startChunk();
      await this.saveRecord();
      await this.uploadChunk(index,final);
    }).catch(async error=>{await this.abortCapture(error);throw error;});
    return this.rotation;
  }
  private async stopCurrentRecorder(){
    const recorder=this.recorder;if(!recorder||recorder.state==='inactive'){this.recorder=null;return;}
    await new Promise<void>(resolve=>{this.stopResolver=resolve;recorder.stop();});
    this.recorder=null;
  }
  private async uploadChunk(index:number,isFinal:boolean){
    if(!this.record)throw Error('Gravação ausente.');
    if(this.record.chunks.some(item=>item.index===index))return;
    const rows=await this.parts(this.record.id,index);if(!rows.length){if(isFinal&&this.record.chunks.length)return;throw Error('Nenhum áudio foi preservado neste trecho.');}
    if(!storage)throw Error('Firebase Storage indisponível.');
    const blob=new Blob(rows.map(item=>item.blob),{type:this.record.mimeType||rows[0].blob.type||'audio/webm'}),extension=blob.type.includes('mp4')?'m4a':'webm';
    const target=storageRef(storage,`pulso/chats/${this.record.context.contextId}/arca/recordings/${this.record.id}/meeting_${this.record.id}_chunk_${index}.${extension}`);
    const info=await new Promise<MeetingChunkInfo>((resolve,reject)=>{
      const task=uploadBytesResumable(target,blob,{contentType:blob.type,customMetadata:{meetingId:this.record!.id,chunkIndex:String(index),final:String(isFinal)}});
      task.on('state_changed',undefined,reject,async()=>{try{resolve({url:await getDownloadURL(target),index,sessionId:this.record!.id,sizeBytes:blob.size,mimeType:blob.type});}catch(error){reject(error);}});
    });
    this.record.chunks=[...this.record.chunks.filter(item=>item.index!==index),info].sort((a,b)=>a.index-b.index);
    this.record.error=null;await this.saveRecord();
    // IndexedDB parts remain until transcription and delivery are durably
    // recorded. A Storage receipt alone is not the terminal handoff.
  }
  private async fail(error:unknown){
    if(!this.record)return;this.record.status='failed';this.record.error=errorMessage(error);await this.saveRecord().catch(()=>undefined);
  }
  private async abortCapture(error:unknown){
    if(this.rotationTimer){clearTimeout(this.rotationTimer);this.rotationTimer=null;}
    try{await this.stopCurrentRecorder();await Promise.allSettled([...this.pendingPartWrites]);}catch{}
    this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;await this.fail(error);
  }
  async stop():Promise<StopMeetingResult>{
    await this.initialize();if(this.stopOperation)return this.stopOperation;
    if(this.record?.status==='pending_delivery'&&this.record.chunks.length)return {sessionId:this.record.id,context:this.record.context,chunks:[...this.record.chunks],recovered:false};
    if(!this.record||!['recording','stopping'].includes(this.record.status))throw Error('Nenhuma reunião está sendo gravada.');
    this.stopOperation=(async()=>{this.record!.status='stopping';await this.saveRecord();try{await this.queueRotation(true);this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;if(!this.record!.chunks.length)throw Error('Nenhum áudio foi capturado ou enviado.');this.record!.status='pending_delivery';await this.saveRecord();return {sessionId:this.record!.id,context:this.record!.context,chunks:[...this.record!.chunks],recovered:false};}catch(error){await this.abortCapture(error);throw error;}finally{this.stopOperation=null;}})();
    return this.stopOperation;
  }
  async recover():Promise<StopMeetingResult>{
    await this.initialize();if(!this.record||!['pending_delivery','recoverable','failed'].includes(this.record.status))throw Error('Nenhuma gravação interrompida está disponível.');
    this.record.status='uploading';this.record.error=null;await this.saveRecord();
    try{
      const rows=await this.parts(this.record.id),indexes=[...new Set(rows.map(item=>item.chunkIndex))].sort((a,b)=>a-b);
      for(let position=0;position<indexes.length;position++)await this.uploadChunk(indexes[position],position===indexes.length-1);
      if(!this.record.chunks.length)throw Error('Nenhum áudio recuperável foi encontrado.');
      this.record.status='pending_delivery';await this.saveRecord();return {sessionId:this.record.id,context:this.record.context,chunks:[...this.record.chunks],recovered:true};
    }catch(error){await this.fail(error);throw error;}
  }
  async clearCompleted(){
    await this.initialize();if(!this.record||!['pending_delivery','completed'].includes(this.record.status))return;
    const id=this.record.id,rows=await this.parts(id),db=await this.database(),tx=db.transaction([PARTS,RECORDINGS],'readwrite');for(const row of rows)tx.objectStore(PARTS).delete(row.key);tx.objectStore(RECORDINGS).delete(id);await transactionDone(tx);
    this.record=null;this.currentSnapshot=snapshot(null);for(const listener of this.listeners)listener();
  }
}

export const meetingRecorderController=new MeetingRecorderController();
