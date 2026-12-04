export class MeetingCaptureLedger {
 private pending=new Set<Promise<void>>();
 private failure:Error|null=null;
 constructor(private readonly persist:(blob:Blob,partIndex:number)=>Promise<void>,private readonly onFailure?:(error:Error)=>void){}
 capture(blob:Blob,partIndex:number){
  const write=this.persist(blob,partIndex).catch(error=>{const normalized=error instanceof Error?error:Error(String(error));this.failure=normalized;this.onFailure?.(normalized);throw normalized;});
  this.pending.add(write);write.finally(()=>this.pending.delete(write)).catch(()=>undefined);return write;
 }
 async settle(){await Promise.allSettled([...this.pending]);if(this.failure)throw this.failure;}
}
