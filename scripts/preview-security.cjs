'use strict';

const MEETING_PROCESS_ENDPOINT='https://us-central1-felipedutraapps.cloudfunctions.net/pulsoProcessMeeting';
const MEETING_PROCESS_ORIGIN=new URL(MEETING_PROCESS_ENDPOINT).origin;
const BUSINESS_PREVIEW_CSP=[
 "connect-src 'self'",
 'https://*.googleapis.com',
 'https://*.firebaseio.com',
 'wss://*.firebaseio.com',
 'https://*.firebaseapp.com',
 'wss://72-62-105-195.nip.io/live-voice/live',
 'https://72-62-105-195.nip.io/tts/v1/audio/speech',
 'https://srv1499601.tailb70e29.ts.net:8443',
 MEETING_PROCESS_ORIGIN+';',
 "frame-src 'self' https://*.firebaseapp.com https://srv1499601.tailb70e29.ts.net:8443;",
].join(' ');

module.exports={MEETING_PROCESS_ENDPOINT,MEETING_PROCESS_ORIGIN,BUSINESS_PREVIEW_CSP};
