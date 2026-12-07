// Internal agent CLI. Reads a request from stdin; never accepts paths or credentials in a request.
// The same transaction/domain is exposed through the authenticated HTTP handler.
const {createVerboDocumentsApi}=require('./verbo-documents-api.cjs');
if(require.main===module){let raw='';process.stdin.on('data',b=>{raw+=b;if(Buffer.byteLength(raw)>256000){console.error('pedido acima do limite');process.exit(1);}});process.stdin.on('end',async()=>{try{const {owner,...input}=JSON.parse(raw);const result=await createVerboDocumentsApi().operate(owner,input);console.log(JSON.stringify(result));}catch(e){console.error(e.message);process.exitCode=1;}});}
