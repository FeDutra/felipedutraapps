const engineHandler=require('./finance-engines/http.cjs').createEngineHandler();
// Read-only adapter. The existing function verifies identity/revocation and owns the projection.
async function handle(req,res,pathname){
 if(await engineHandler(req,res,pathname))return true;
 if(pathname!=='/api/pulso/lastro/snapshot')return false;
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 if(req.method!=='POST'){send(405,{error:'method_not_allowed'});return true;}
 const authorization=req.headers.authorization;
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(authorization||'')){send(401,{error:'authentication_required'});return true;}
 try{const upstream=await fetch('https://us-central1-felipedutraapps.cloudfunctions.net/pulsoFinanceRead',{method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000),redirect:'error'});const data=await upstream.json();send(upstream.status,data);}catch{send(502,{error:'snapshot_unavailable'});}return true;
}
module.exports={handle};
