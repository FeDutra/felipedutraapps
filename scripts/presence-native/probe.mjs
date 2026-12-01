import {connectGateway} from './gateway.mjs';
const client=await connectGateway();let voice;
const sessionKey='agent:main:pulso:presence-native-lab-20261129';
try{
 voice=await client.request('talk.client.create',{sessionKey,provider:'openai',model:'gpt-live-1.1',voice:'marin',transport:'webrtc',capabilities:['gateway-control-v1']},{timeoutMs:40000});
 console.log(JSON.stringify({created:true,provider:voice.provider,model:voice.model,transport:voice.transport,gatewayControl:voice.clientControl?.owner,hasOffer:!!voice.offerUrl}));
}catch(e){console.log(JSON.stringify({created:false,error:String(e.message).replace(/(?:sk-|Bearer\s)[^\s]+/g,'[redacted]')}));}
finally{if(voice)await client.request('talk.client.close',{sessionKey,voiceSessionId:voice.voiceSessionId}).then(()=>console.log('closed'),()=>console.log('close_failed'));client.stop();}
