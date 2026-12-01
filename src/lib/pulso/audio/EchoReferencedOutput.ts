/** Local WebRTC playout gives browser AEC a remote-audio reference for WebAudio.
 * Peers are in this tab, with no ICE servers, credentials, network audio service,
 * recording or second audible output. Native AEC remains responsible for double-talk.
 */
export class EchoReferencedOutput {
  readonly input: MediaStreamAudioDestinationNode;
  private sender = new RTCPeerConnection({iceServers: []});
  private receiver = new RTCPeerConnection({iceServers: []});
  private audio = new Audio();
  private closed = false;
  private generation = 0;
  private unmute: ReturnType<typeof setTimeout> | null = null;
  constructor(context: AudioContext) { this.input = context.createMediaStreamDestination(); }
  async start() {
    const senderCandidates: RTCIceCandidateInit[] = [], receiverCandidates: RTCIceCandidateInit[] = [];
    const forward = async (peer: RTCPeerConnection, candidate: RTCIceCandidate, pending: RTCIceCandidateInit[]) => {
      if (this.closed) return;
      if (!peer.remoteDescription) {pending.push(candidate.toJSON()); return;}
      try { await peer.addIceCandidate(candidate); } catch { /* connection timeout reports failure */ }
    };
    this.sender.onicecandidate = e => {if(e.candidate)void forward(this.receiver,e.candidate,receiverCandidates);};
    this.receiver.onicecandidate = e => {if(e.candidate)void forward(this.sender,e.candidate,senderCandidates);};
    this.audio.autoplay = true;
    this.audio.setAttribute('playsinline', '');
    const connected = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('echo_reference_timeout')), 8000);
      this.receiver.onconnectionstatechange = () => {
        if(this.receiver.connectionState==='connected'){clearTimeout(timeout);resolve();}
        if(['failed','closed'].includes(this.receiver.connectionState)){clearTimeout(timeout);reject(new Error('echo_reference_connection_failed'));}
      };
    });
    // Attach rejection immediately, even if negotiation fails first.
    void connected.catch(() => {});
    this.receiver.ontrack = event => {this.audio.srcObject = event.streams[0] || new MediaStream([event.track]);};
    for(const track of this.input.stream.getTracks())this.sender.addTrack(track,this.input.stream);
    await this.sender.setLocalDescription(await this.sender.createOffer());
    await this.receiver.setRemoteDescription(this.sender.localDescription!);
    for(const candidate of receiverCandidates.splice(0))await this.receiver.addIceCandidate(candidate);
    await this.receiver.setLocalDescription(await this.receiver.createAnswer());
    await this.sender.setRemoteDescription(this.receiver.localDescription!);
    for(const candidate of senderCandidates.splice(0))await this.sender.addIceCandidate(candidate);
    await connected;
    if(this.closed)throw new Error('echo_reference_closed');
    await this.audio.play();
  }
  /** Drop the small receiver jitter buffer on barge-in as well as scheduled sources. */
  interrupt() {
    const generation = ++this.generation;
    this.audio.muted = true;
    if(this.unmute)clearTimeout(this.unmute);
    this.unmute = setTimeout(() => {if(!this.closed&&generation===this.generation)this.audio.muted=false;this.unmute=null;},180);
  }
  stop() {
    this.closed = true;
    if(this.unmute)clearTimeout(this.unmute);
    this.audio.pause();this.audio.srcObject=null;
    this.sender.close();this.receiver.close();
    this.input.disconnect();this.input.stream.getTracks().forEach(track=>track.stop());
  }
}
