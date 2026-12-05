import {useCallback,useSyncExternalStore} from 'react';
import {meetingRecorderController,type MeetingCaptureContext,type StopMeetingResult} from '../services/meetingRecorderController';

const serverSnapshot={status:'idle',sessionId:null,context:null,startedAt:null,durableBytes:0,uploadedChunks:0,error:null} as const;

/**
 * React subscription only. Capture, immutable scope and recovery live in the
 * module-level controller, so changing chat or bench cannot unmount the stream.
 */
export function useMeetingRecorder(){
  const snapshot=useSyncExternalStore(meetingRecorderController.subscribe,meetingRecorderController.getSnapshot,()=>serverSnapshot);
  const startRecording=useCallback((context:MeetingCaptureContext)=>meetingRecorderController.start(context),[]);
  const stopRecording=useCallback(()=>meetingRecorderController.stop(),[]);
  const recoverRecording=useCallback(()=>meetingRecorderController.recover(),[]);
  const clearCompleted=useCallback(()=>meetingRecorderController.clearCompleted(),[]);
  return {
    snapshot,
    isRecording:snapshot.status==='recording'||snapshot.status==='uploading'||snapshot.status==='stopping',
    recoverable:snapshot.status==='pending_delivery'||snapshot.status==='recoverable'||snapshot.status==='failed',
    startRecording,
    stopRecording,
    recoverRecording,
    clearCompleted,
  } satisfies {
    snapshot: typeof snapshot;
    isRecording:boolean;
    recoverable:boolean;
    startRecording:(context:MeetingCaptureContext)=>Promise<{sessionId:string}>;
    stopRecording:()=>Promise<StopMeetingResult>;
    recoverRecording:()=>Promise<StopMeetingResult>;
    clearCompleted:()=>Promise<void>;
  };
}

export type {MeetingCaptureContext,MeetingChunkInfo,StopMeetingResult} from '../services/meetingRecorderController';
