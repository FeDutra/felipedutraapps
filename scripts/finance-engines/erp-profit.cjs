'use strict';
// ERPNext v16 standard P&L contract. Never derive business profit from bank entries.
function parseProfitReport(raw,{binding,period,currency,accounts,costCenter,minor,fail}) {
 const report=raw?.message;
 if(!report||!Array.isArray(report.result)||!Array.isArray(report.report_summary)||report.report_summary.length!==3||report.prepared_report)fail('native_profit_report_invalid');
 // The standard report returns income, expense, profit in this fixed order.
 // Labels are translated by Frappe and are not used as financial identifiers.
 const values=report.report_summary.map(row=>{
  if(row.datatype!=='Currency'||row.currency!==currency||typeof row.value!=='string'||!/^[-]?\d+(\.\d+)?$/.test(row.value))fail('native_profit_report_invalid');
  return minor(row.value,currency);
 });
 const difference=BigInt(values[0])-BigInt(values[1])-BigInt(values[2]);
 if(difference>1n||difference< -1n)fail('native_profit_report_inconsistent');
 const known=new Map(accounts.map(a=>[a.providerBinding.externalId,a]));const seen=new Set();
 const rows=report.result.filter(row=>row.is_group===0).map(row=>{
  const account=known.get(row.account);
  if(!account||seen.has(row.account)||row.currency!==currency||row.year_start_date!==period.start||row.year_end_date!==period.end||typeof row.total!=='string')fail('native_profit_report_scope_invalid');
  seen.add(row.account);
  return {accountId:account.id,name:account.name,rootType:account.rootType,amountMinor:minor(row.total,currency),providerBinding:account.providerBinding};
 });
 return {source:'erpnext_native',reportName:'Profit and Loss Statement',basis:'accrual',company:binding.company,currency,period,costCenter:costCenter?{id:costCenter.id,name:costCenter.name}:null,incomeMinor:values[0],expenseMinor:values[1],profitMinor:values[2],rows,noActivity:rows.length===0};
}
module.exports={parseProfitReport};
