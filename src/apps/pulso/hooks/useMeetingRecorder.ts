import { useState, useRef, useCallback, useEffect } from 'react';
import { storage } from '../../../shared/lib/firebase/client';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import {listRecoverableMeetingChunks,meetingChunkKey,persistMeetingChunk,updateMeetingChunk} from '../lib/meetingRecordingStore';

export interface MeetingChunkInfo {
  url: string;
  index: number;
  sessionId: string;
  sizeBytes: number;
  mimeType: string;
}

interface StopMeetingResult {
  sessionId: string;
  chunks: MeetingChunkInfo[];
}

// Five-minute chunks stay comfortably below provider and Storage limits.
const MEETING_CHUNK_DURATION_MS = 5 * 60 * 1000;
const MEETING_CHUNK_OVERLAP_MS = 750;

export function useMeetingRecorder(
  contextId: string,
  onChunkUploaded?: (chunk: MeetingChunkInfo, isFinal: boolean) => void,
) {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionIdRef = useRef('');
  const sessionContextIdRef = useRef(contextId);
  const chunkIndexRef = useRef(0);
  const uploadedChunksRef = useRef<MeetingChunkInfo[]>([]);
  const pendingUploadsRef = useRef<Set<Promise<MeetingChunkInfo>>>(new Set());
  const uploadErrorRef = useRef<Error | null>(null);
  const isStoppingRef = useRef(false);
  const activeRecordersRef = useRef(new Set<MediaRecorder>());

  const onChunkUploadedRef = useRef(onChunkUploaded);
  useEffect(() => {
    onChunkUploadedRef.current = onChunkUploaded;
  }, [onChunkUploaded]);

  const uploadChunk = useCallback(async (blob: Blob, index: number, isFinal: boolean, recoveredSessionId?:string, recoveredContextId?:string) => {
    if (!storage) return Promise.reject(new Error('Firebase Storage indisponível.'));

    const sessionId = recoveredSessionId||sessionIdRef.current;
    const targetContextId=recoveredContextId||sessionContextIdRef.current||contextId;
    const key=meetingChunkKey(sessionId,index);
    await persistMeetingChunk({key,sessionId,contextId:targetContextId,index,blob,mimeType:blob.type,sizeBytes:blob.size,state:'captured',createdAt:Date.now(),updatedAt:Date.now()});
    await updateMeetingChunk(key,{state:'uploading',error:undefined});
    const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
    const filename = `meeting_${sessionId}_chunk_${index}.${extension}`;
    const target = storageRef(storage, `pulso/chats/${targetContextId}/arca/recordings/${sessionId}/${filename}`);

    const promise = new Promise<MeetingChunkInfo>((resolve, reject) => {
      const task = uploadBytesResumable(target, blob, { contentType: blob.type });
      task.on('state_changed', undefined, reject, async () => {
        try {
          const url = await getDownloadURL(target);
          const info: MeetingChunkInfo = {
            url,
            index,
            sessionId,
            sizeBytes: blob.size,
            mimeType: blob.type,
          };
          if(sessionId===sessionIdRef.current){
            uploadedChunksRef.current.push(info);
            uploadedChunksRef.current.sort((a, b) => a.index - b.index);
            onChunkUploadedRef.current?.(info, isFinal);
          }
          await updateMeetingChunk(key,{state:'uploaded',url,error:undefined});
          resolve(info);
        } catch (error) {
          reject(error);
        }
      });
    }).catch((error: unknown) => {
      const normalized = error instanceof Error ? error : new Error(String(error));
      uploadErrorRef.current = normalized;
      void updateMeetingChunk(key,{state:'failed',error:normalized.message});
      throw normalized;
    });

    pendingUploadsRef.current.add(promise);
    promise.finally(() => pendingUploadsRef.current.delete(promise)).catch(() => undefined);
    return promise;
  }, [contextId]);

  useEffect(()=>{
    let cancelled=false;
    void listRecoverableMeetingChunks(contextId).then(chunks=>{
      for(const chunk of chunks){
        if(cancelled)break;
        const retry=uploadChunk(chunk.blob,chunk.index,false,chunk.sessionId,chunk.contextId);
        pendingUploadsRef.current.add(retry);
        retry.finally(()=>pendingUploadsRef.current.delete(retry)).catch(()=>undefined);
      }
    }).catch(()=>undefined);
    return()=>{cancelled=true;};
  },[contextId,uploadChunk]);

  const startRecording = useCallback(async (targetContextId=contextId): Promise<{ sessionId: string }> => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('Gravação de reunião não é suportada neste navegador.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    sessionIdRef.current = `meeting_${Date.now()}`;
    sessionContextIdRef.current=targetContextId;
    chunkIndexRef.current = 0;
    uploadedChunksRef.current = [];
    uploadErrorRef.current = null;
    isStoppingRef.current = false;
    setIsRecording(true);

    const recordChunk = () => {
      if (!streamRef.current) return;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      mediaRecorderRef.current = recorder;
      activeRecordersRef.current.add(recorder);
      const index = chunkIndexRef.current++;
      const audioParts: Blob[] = [];

      recorder.ondataavailable = event => {
        if (event.data.size > 0) audioParts.push(event.data);
      };

      recorder.onstop = () => {
        activeRecordersRef.current.delete(recorder);
        if (audioParts.length === 0) return;
        const blob = new Blob(audioParts, { type: mimeType });
        const isFinal = isStoppingRef.current && recorder === mediaRecorderRef.current;
        const pending=uploadChunk(blob,index,isFinal);
        pendingUploadsRef.current.add(pending);
        pending.finally(()=>pendingUploadsRef.current.delete(pending)).catch(()=>undefined);
      };

      recorder.start(1000);
      return recorder;
    };

    recordChunk();
    intervalRef.current = setInterval(() => {
      const recorder = mediaRecorderRef.current;
      if (recorder?.state !== 'recording'||isStoppingRef.current) return;
      recordChunk();
      window.setTimeout(()=>{if(recorder.state==='recording'){recorder.requestData();recorder.stop();}},MEETING_CHUNK_OVERLAP_MS);
    }, MEETING_CHUNK_DURATION_MS);

    return { sessionId: sessionIdRef.current };
  }, [uploadChunk]);

  const stopRecording = useCallback(async (): Promise<StopMeetingResult> => {
    isStoppingRef.current = true;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const recorders=[...activeRecordersRef.current];
    await Promise.all(recorders.map(recorder=>recorder.state==='recording'?new Promise<void>(resolve=>{const previous=recorder.onstop;recorder.onstop=event=>{previous?.call(recorder,event);resolve();};recorder.requestData();recorder.stop();}):Promise.resolve()));

    // onstop schedules the final upload synchronously; wait for every chunk,
    // including uploads that were still running from previous rotations.
    await Promise.allSettled([...pendingUploadsRef.current]);

    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
    activeRecordersRef.current.clear();
    setIsRecording(false);

    if (uploadErrorRef.current) throw uploadErrorRef.current;
    if (uploadedChunksRef.current.length === 0) {
      throw new Error('Nenhum áudio foi capturado ou enviado.');
    }

    return {
      sessionId: sessionIdRef.current,
      chunks: [...uploadedChunksRef.current],
    };
  }, []);

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
    for(const recorder of activeRecordersRef.current)if(recorder.state==='recording')recorder.stop();
    activeRecordersRef.current.clear();
  }, []);

  return { isRecording, startRecording, stopRecording };
}
