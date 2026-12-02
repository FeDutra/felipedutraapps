'use strict';
// Runtime-neutral, read-only financial providers. No database writes or bank sync.
const {createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const {parseProfitReport}=require('./erp-profit.cjs');
class FinanceError extends Error { constructor(code,status=502){super(code);this.code=code;this.status=status;} }
const fail=(code,status)=>{throw new FinanceError(code,status);};
const text=(v)=>typeof v==='string'&&v.length>0&&v.length<=512;
const integer=(v)=>Number.isSafeInteger(v);
const optionalText=v=>{if(v==null||v==='')return null;if(!text(v))fail('provider_schema_invalid');return v;};
const date=(v)=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;};
function validateBinding(b){
 if(!b||!text(b.id)||!text(b.ownerId)||!text(b.entityId)||!['self','business'].includes(b.scope)||!Array.isArray(b.allowedUids)||!b.allowedUids.length||!b.allowedUids.every(text))fail('invalid_binding',503);
 if(!['erpnext','sure'].includes(b.provider)||(b.provider==='erpnext'&&(!text(b.company)||b.scope!=='business'))||(b.provider==='sure'&&b.scope!=='self'))fail('invalid_binding',503);
 let u;try{u=new URL(b.baseUrl);}catch{fail('invalid_provider_url',503);}
 if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||(u.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(u.hostname))))fail('invalid_provider_url',503);
 if(b.dataClass&&!['synthetic','real','unverified'].includes(b.dataClass))fail('invalid_binding',503);
 if(!text(b.credentialFile)||!b.credentialFile.startsWith('/'))fail('invalid_credential_reference',503);
 return b;
}
function publicBinding(b){return {id:b.id,label:b.label||(b.scope==='business'?b.company:'financeiro pessoal'),ownerId:b.ownerId,entityId:b.entityId,scope:b.scope,provider:b.provider,mode:'read_only',dataClass:b.dataClass||'unverified',connectionState:'configured_unverified',capabilities:{accounts:true,transactions:b.provider==='sure',ledgerEntries:b.provider==='erpnext',cashFlow:b.provider==='sure',profitAndLoss:b.provider==='erpnext',bankConsent:false,payments:false,taxFiling:false}};}
async function privateJson(file){const stat=await fs.stat(file);if(!stat.isFile()||(stat.mode&0o077)!==0)fail('private_file_permissions',503);try{return JSON.parse(await fs.readFile(file,'utf8'));}catch{fail('private_config_unavailable',503);}}
async function loadRegistry(file=process.env.PULSO_FINANCE_ENGINES_CONFIG){if(!file)return [];let config;try{config=await privateJson(file);}catch(e){if(e instanceof FinanceError)throw e;fail('private_config_unavailable',503);}if(config.version!==1||!Array.isArray(config.bindings))fail('invalid_config',503);const ids=new Set();return config.bindings.map(b=>{validateBinding(b);if(ids.has(b.id))fail('duplicate_binding',503);ids.add(b.id);return b;});}
function selectBinding(bindings,uid,id){if(!text(uid))fail('authentication_required',401);const b=bindings.find(x=>x.id===id&&x.allowedUids.includes(uid));if(!b)fail('scope_not_available',404);return validateBinding(b);}
async function credential(b){let c;try{c=await privateJson(b.credentialFile);}catch(e){if(e instanceof FinanceError)throw e;fail('credential_unavailable',503);}if(b.provider==='sure'){if(!text(c.apiKey))fail('credential_unavailable',503);return {'X-Api-Key':c.apiKey};}if(!text(c.apiKey)||!text(c.apiSecret))fail('credential_unavailable',503);return {Authorization:'token '+c.apiKey+':'+c.apiSecret};}
function scopedId(b,kind,id){return 'fin_'+createHash('sha256').update(JSON.stringify([b.ownerId,b.entityId,b.scope,b.id,kind,id])).digest('hex').slice(0,32);}
function bindingRef(b,id){return {bindingId:b.id,provider:b.provider,externalId:id};}
async function request(b,path,params,headers,fetchImpl,budget){if(Date.now()>=budget.deadline||budget.bytes>=8_000_000)fail('snapshot_budget_exceeded',503);if(budget.signal?.aborted)fail('snapshot_cancelled',499);const u=new URL(path,b.baseUrl);for(const [k,v] of Object.entries(params||{}))u.searchParams.set(k,String(v));let r;try{r=await fetchImpl(u,{method:'GET',headers:{Accept:'application/json',...headers},redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(Math.max(1,Math.min(12000,budget.deadline-Date.now()))),...(budget.signal?[budget.signal]:[])])});}catch{fail('provider_unavailable',503);}if(!r.ok)fail(r.status===401||r.status===403?'provider_authentication_failed':'provider_unavailable',r.status===401||r.status===403?424:502);if(Number(r.headers?.get('content-length'))>4_000_000)fail('provider_response_too_large');let raw;try{if(r.body?.getReader){const reader=r.body.getReader();const chunks=[];let size=0;for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;budget.bytes+=part.value.byteLength;if(budget.bytes>8_000_000){await reader.cancel();fail('snapshot_budget_exceeded',503);}if(size>4_000_000){await reader.cancel();fail('provider_response_too_large');}chunks.push(Buffer.from(part.value));}raw=Buffer.concat(chunks).toString('utf8');}else{raw=await r.text();budget.bytes+=Buffer.byteLength(raw);if(budget.bytes>8_000_000)fail('snapshot_budget_exceeded',503);}}catch(e){if(e instanceof FinanceError)throw e;fail('provider_response_invalid');}if(raw.length>4_000_000)fail('provider_response_too_large');try{return JSON.parse(raw,(key,value,context)=>{if(['debit_in_account_currency','credit_in_account_currency','value','total'].includes(key)&&typeof value==='number'){if(!context?.source)fail('decimal_parser_unavailable',503);return context.source;}return value;});}catch(e){if(e instanceof FinanceError)throw e;fail('provider_response_invalid');}}
function period(p){if(!p||!date(p.start)||!date(p.end)||p.start>p.end||(Date.parse(p.end)-Date.parse(p.start)>366*86400000))fail('invalid_period',400);return p;}
function minor(value,currency){
 if(!/^[A-Z]{3}$/.test(currency)||!Intl.supportedValuesOf('currency').includes(currency))fail('provider_currency_invalid');
 const digits=new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
 if(typeof value==='number'&&Math.abs(value)>1_000_000_000)fail('provider_amount_requires_decimal_string');
 const raw=String(value);if(!/^-?\d+(\.\d+)?$/.test(raw))fail('provider_amount_invalid');
 const negative=raw.startsWith('-');const [whole,fraction='']=raw.replace(/^-/, '').split('.');
 const padded=fraction.padEnd(digits,'0');let result=BigInt(whole)*10n**BigInt(digits)+BigInt(padded.slice(0,digits)||'0');
 if(Number(padded[digits]||'0')>=5)result+=1n;if(negative)result=-result;
 if(result>BigInt(Number.MAX_SAFE_INTEGER)||result<BigInt(Number.MIN_SAFE_INTEGER))fail('provider_amount_invalid');return Number(result);
}
function base(b,p){return {version:1,binding:publicBinding(b),period:p,generatedAt:new Date().toISOString(),state:'available',coverage:{complete:true,missing:[]},accounts:[],transactions:[],ledgerEntries:[],reports:{}};}
async function readSure(b,p,headers,fetchImpl,budget){const result=base(b,p);async function pages(path,key,params={}){const rows=[];for(let page=1;page<=100;page++){const value=await request(b,path,{...params,page,per_page:100},headers,fetchImpl,budget);if(!Array.isArray(value[key])||value[key].length>100||!integer(value.pagination?.total_pages)||value.pagination.total_pages<0||value.pagination.page!==page)fail('provider_schema_invalid');rows.push(...value[key]);if(page>=value.pagination.total_pages)return rows;}result.coverage.complete=false;result.coverage.missing.push('pagination_limit');return rows;}
 const accounts=await pages('/api/v1/accounts','accounts',{include_disabled:true});const accountIds=new Set();result.accounts=accounts.map(a=>{if(!text(a.id)||!text(a.name)||!integer(a.balance_cents)||!/^[A-Z]{3}$/.test(a.currency))fail('provider_schema_invalid');accountIds.add(a.id);return {id:scopedId(b,'account',a.id),name:a.name,currency:a.currency,balanceMinor:a.balance_cents,balanceBasis:'current',balanceObservedAt:result.generatedAt,status:a.status||'unknown',kind:a.account_type||'unknown',providerBinding:bindingRef(b,a.id)};});
 const rows=await pages('/api/v1/transactions','transactions',{start_date:p.start,end_date:p.end});const seen=new Set();result.transactions=rows.map(t=>{if(!text(t.id)||seen.has(t.id)||!accountIds.has(t.account?.id)||!date(t.date)||t.date<p.start||t.date>p.end||!integer(t.signed_amount_cents)||!/^[A-Z]{3}$/.test(t.currency))fail('provider_scope_or_schema_invalid');seen.add(t.id);return {id:scopedId(b,'transaction',t.id),date:t.date,description:optionalText(t.name)||'',amountMinor:t.signed_amount_cents,currency:t.currency,accountId:scopedId(b,'account',t.account.id),excluded:!!t.excluded,splitParent:!!t.split_parent,kind:t.kind||'unknown',transfer:!!t.transfer,category:optionalText(t.category?.name),providerBinding:bindingRef(b,t.id)};});
 // Reporting semantics (transfers, splits, refunds) stay with Sure, not summed here.
 try {
  // The monthly summary is gross income/spending. Sankey is net-by-category,
  // and MUST NOT be labelled as gross revenue/expense (uncategorized rows net).
  const lastDay=new Date(Date.UTC(Number(p.start.slice(0,4)),Number(p.start.slice(5,7)),0)).getUTCDate();
  if(!p.start.endsWith('-01')||p.end!==p.start.slice(0,7)+'-'+lastDay)fail('native_report_requires_calendar_month');
  const report=await request(b,'/api/v1/cash_flow',{month:p.start},headers,fetchImpl,budget);
  const decimal=v=>typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v);
  if(!/^[A-Z]{3}$/.test(report.currency)||report.period?.start_date!==p.start||!date(report.period?.end_date)||report.period.end_date<p.start||report.period.end_date>p.end||!['income','spending','net_savings'].every(k=>decimal(report[k])))fail('provider_report_invalid');
  result.reports.cashFlow={source:'sure_native',basis:'monthly_summary',currency:report.currency,period:{start:report.period.start_date,end:report.period.end_date},requestedPeriod:p,asOf:report.as_of,timeZone:report.time_zone,incomeDecimal:report.income,spendingDecimal:report.spending,netSavingsDecimal:report.net_savings};
 } catch(e) {result.coverage.missing.push('native_cash_flow_unavailable');result.coverage.complete=false;}
 if(!result.coverage.complete)result.state='partial';return result;
}
async function readErpnext(b,p,headers,fetchImpl,budget,options={}){const result=base(b,p);async function pages(doctype,fields,filters){let rows=[];for(let start=0;start<10000;start+=100){const value=await request(b,'/api/resource/'+encodeURIComponent(doctype),{fields:JSON.stringify(fields),filters:JSON.stringify(filters),limit_page_length:100,limit_start:start,order_by:'name asc'},headers,fetchImpl,budget);if(!Array.isArray(value.data)||value.data.length>100)fail('provider_schema_invalid');for(const row of value.data)if(row.company!==b.company)fail('provider_scope_mismatch');rows.push(...value.data);if(value.data.length<100)return rows;}result.coverage.complete=false;result.coverage.missing.push('pagination_limit');return rows;}
 const accounts=await pages('Account',['name','account_name','company','account_currency','account_type','root_type','is_group'],[['company','=',b.company],['is_group','=',0]]);let companyCurrency=null;
 {const company=await request(b,'/api/resource/Company',{fields:JSON.stringify(['name','default_currency']),filters:JSON.stringify([['name','=',b.company]]),limit_page_length:2},headers,fetchImpl,budget);if(!Array.isArray(company.data)||company.data.length!==1||company.data[0].name!==b.company||!/^[A-Z]{3}$/.test(company.data[0].default_currency))fail('provider_scope_or_schema_invalid');companyCurrency=company.data[0].default_currency;}
 const ids=new Set();result.accounts=accounts.map(a=>{a={...a,account_currency:a.account_currency||companyCurrency};return a;}).map(a=>{if(!text(a.name)||!/^[A-Z]{3}$/.test(a.account_currency))fail('provider_schema_invalid');ids.add(a.name);return {id:scopedId(b,'account',a.name),name:a.account_name||a.name,currency:a.account_currency,balanceMinor:null,kind:a.account_type||a.root_type,rootType:a.root_type,providerBinding:bindingRef(b,a.name)};});
 let costCenter=null;result.dimensions={costCenters:[]};
 try{
  const centers=await pages('Cost Center',['name','cost_center_name','company','is_group'],[['company','=',b.company],['is_group','=',0]]);
  result.dimensions.costCenters=centers.map(c=>{if(!text(c.name)||c.is_group)fail('provider_schema_invalid');return {id:scopedId(b,'cost_center',c.name),name:c.cost_center_name||c.name,providerBinding:bindingRef(b,c.name)};});
 }catch(e){if(options.costCenterId)throw e;result.coverage.missing.push('cost_centers_unavailable');result.coverage.complete=false;}
 if(options.costCenterId){costCenter=result.dimensions.costCenters.find(c=>c.id===options.costCenterId);if(!costCenter)fail('cost_center_not_available',404);}
 const entryFilters=[['company','=',b.company],['posting_date','>=',p.start],['posting_date','<=',p.end],['is_cancelled','=',0]];
 if(costCenter)entryFilters.push(['cost_center','=',costCenter.providerBinding.externalId]);
 const entries=await pages('GL Entry',['name','company','posting_date','account','account_currency','debit_in_account_currency','credit_in_account_currency','voucher_type','voucher_no','cost_center','project','is_cancelled'],entryFilters);const seen=new Set();result.ledgerEntries=entries.map(e=>{if(!text(e.name)||seen.has(e.name)||!ids.has(e.account)||!date(e.posting_date)||e.posting_date<p.start||e.posting_date>p.end||e.is_cancelled||(costCenter&&e.cost_center!==costCenter.providerBinding.externalId))fail('provider_scope_or_schema_invalid');seen.add(e.name);return {id:scopedId(b,'ledger',e.name),date:e.posting_date,accountId:scopedId(b,'account',e.account),currency:e.account_currency,debitMinor:minor(e.debit_in_account_currency,e.account_currency),creditMinor:minor(e.credit_in_account_currency,e.account_currency),costCenter:optionalText(e.cost_center),project:optionalText(e.project),document:{type:optionalText(e.voucher_type),id:optionalText(e.voucher_no)},providerBinding:bindingRef(b,e.name)};});
 try{
  const filters={company:b.company,filter_based_on:'Date Range',period_start_date:p.start,period_end_date:p.end,periodicity:'Monthly',accumulated_values:0,include_default_book_entries:1,selected_view:'Report',presentation_currency:companyCurrency};
  if(costCenter)filters.cost_center=[costCenter.providerBinding.externalId];
  const raw=await request(b,'/api/method/frappe.desk.query_report.run',{report_name:'Profit and Loss Statement',filters:JSON.stringify(filters),ignore_prepared_report:1},headers,fetchImpl,budget);
  result.reports.profitAndLoss=parseProfitReport(raw,{binding:b,period:p,currency:companyCurrency,accounts:result.accounts,costCenter,minor,fail});
 }catch(e){result.coverage.missing.push('native_profit_report_unavailable');}
 result.selectedCostCenter=costCenter?{id:costCenter.id,name:costCenter.name}:null;
 result.coverage.missing.push('native_balance_report_not_requested','brazil_tax_localization_not_validated','bank_reconciliation_not_validated');result.coverage.complete=false;result.state='partial';return result;
}
async function readSnapshot(b,p,{fetchImpl=fetch,headers,signal,costCenterId}={}){validateBinding(b);period(p);if(costCenterId!=null&&(!text(costCenterId)||b.provider!=='erpnext'))fail('invalid_cost_center',400);const auth=headers||await credential(b);const budget={deadline:Date.now()+30000,bytes:0,signal};const result=await (b.provider==='sure'?readSure:readErpnext)(b,p,auth,fetchImpl,budget,{costCenterId});result.binding.connectionState='verified_read';return result;}
module.exports={FinanceError,validateBinding,publicBinding,loadRegistry,selectBinding,scopedId,readSnapshot,minor};
