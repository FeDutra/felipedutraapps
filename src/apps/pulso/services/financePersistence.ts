import { doc, runTransaction } from 'firebase/firestore';
import { db } from '@/shared/lib/firebase/client';
import { firestorePaths } from './firestorePaths';
import {
  financeReferenceKey, mergeFinanceFacts, stableFinanceFactId,
  validateGoal, type FinanceException, type FinanceFact, type FinanceGoal, type FinanceReference, type ValueProvenance,
} from '../lib/lastroDomain';

type Binding = { id:string; label:string; scope:'self'|'business'; provider:'sure'|'erpnext'; ownerId?:string; entityId?:string };
export type EngineSnapshot = {
  binding:Binding; period:{start:string;end:string}; generatedAt:string; coverage:{complete:boolean};
  accounts:Array<{id:string;currency:string;balanceMinor:number|null}>;
  transactions:Array<{id:string;date:string;currency:string;amountMinor:number}>;
  ledgerEntries:Array<{id:string;date:string;currency:string;debitMinor:number;creditMinor:number}>;
  reports:{profitAndLoss?:{currency:string;incomeMinor:number;expenseMinor:number;profitMinor:number};cashFlow?:{currency:string;incomeDecimal:string;spendingDecimal:string;netSavingsDecimal:string}};
};
const minorFromDecimal=(value:string,currency:string)=>{const digits=new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits??2,negative=value.startsWith('-'),[whole,fraction='']=value.replace(/^-/,'').split('.'),minor=Number(whole)*10**digits+Number(fraction.padEnd(digits,'0').slice(0,digits));return negative?-minor:minor;};

export function engineSnapshotFacts(snapshot:EngineSnapshot,accessOwnerUid:string){
 const ownerId=snapshot.binding.ownerId||accessOwnerUid,entityId=snapshot.binding.entityId||snapshot.binding.scope,reconciliation=snapshot.coverage.complete?'reconciled':'partial';
 const provenance=(suffix:string):ValueProvenance=>({sourceId:`${snapshot.binding.id}:${suffix}`,sourceLabel:`${snapshot.binding.label} · ${snapshot.binding.provider}`,engine:snapshot.binding.provider,observedAt:snapshot.generatedAt,period:snapshot.period,reconciliation,ageMs:0});
 const fact=(externalId:string,kind:string,minor:number,currency:string,states:FinanceFact['states']):FinanceFact=>{const identity={scope:snapshot.binding.scope,ownerId,entityId,bindingId:snapshot.binding.id,externalId,kind};return{...identity,id:stableFinanceFactId(identity),amount:{minor,currency,provenance:provenance(externalId)},states,sourceRevision:snapshot.generatedAt,updatedAt:snapshot.generatedAt};};
 const result:FinanceFact[]=[];
 for(const account of snapshot.accounts)if(account.balanceMinor!==null)result.push(fact(account.id,'observed_balance',account.balanceMinor,account.currency,{realized:{at:snapshot.generatedAt,evidenceId:account.id}}));
 for(const item of snapshot.transactions)result.push(fact(item.id,'movement',item.amountMinor,item.currency,{realized:{at:item.date,evidenceId:item.id},...(item.amountMinor>=0?{received:{at:item.date,evidenceId:item.id}}:{paid:{at:item.date,evidenceId:item.id}})}));
 for(const item of snapshot.ledgerEntries){if(item.debitMinor)result.push(fact(`${item.id}:debit`,'ledger_debit',item.debitMinor,item.currency,{realized:{at:item.date,evidenceId:item.id}}));if(item.creditMinor)result.push(fact(`${item.id}:credit`,'ledger_credit',item.creditMinor,item.currency,{realized:{at:item.date,evidenceId:item.id}}));}
 const profit=snapshot.reports.profitAndLoss;if(profit)result.push(
  fact('profit:income','result_income',profit.incomeMinor,profit.currency,{realized:{at:snapshot.period.end,evidenceId:'profit'}}),
  fact('profit:expense','result_expense',profit.expenseMinor,profit.currency,{realized:{at:snapshot.period.end,evidenceId:'profit'}}),
  fact('profit:net','result_net',profit.profitMinor,profit.currency,{realized:{at:snapshot.period.end,evidenceId:'profit'}}),
 );
 const cash=snapshot.reports.cashFlow;if(cash)result.push(
  fact('cash:income','cash_income',minorFromDecimal(cash.incomeDecimal,cash.currency),cash.currency,{received:{at:snapshot.period.end,evidenceId:'cash-flow'}}),
  fact('cash:spending','cash_spending',minorFromDecimal(cash.spendingDecimal,cash.currency),cash.currency,{paid:{at:snapshot.period.end,evidenceId:'cash-flow'}}),
  fact('cash:net','cash_net',minorFromDecimal(cash.netSavingsDecimal,cash.currency),cash.currency,{realized:{at:snapshot.period.end,evidenceId:'cash-flow'}}),
 );
 return result;
}

export async function persistEngineSnapshot(snapshot:EngineSnapshot,accessOwnerUid:string){
 if(!db)throw Error('firestore_unavailable');const facts=engineSnapshotFacts(snapshot,accessOwnerUid),cursorId=`${accessOwnerUid}:${snapshot.binding.id}`;
 await runTransaction(db,async transaction=>{for(const fact of facts){const reference=doc(db,firestorePaths.financeFact(fact.id)),previous=await transaction.get(reference),prior=previous.exists()?previous.data().fact as FinanceFact:undefined,merged=mergeFinanceFacts(prior?[prior]:[],[fact]);transaction.set(reference,{schema:1,accessOwnerUid,fact:merged.facts[0],updatedAt:snapshot.generatedAt},{merge:true});for(const exception of merged.exceptions)transaction.set(doc(db,firestorePaths.financeException(exception.id)),{schema:1,accessOwnerUid,exception},{merge:true});}transaction.set(doc(db,firestorePaths.financeCursor(cursorId)),{schema:1,accessOwnerUid,bindingId:snapshot.binding.id,cursor:snapshot.generatedAt,sourceRevision:snapshot.generatedAt,updatedAt:snapshot.generatedAt},{merge:true});});
 const reference:FinanceReference={version:1,scope:snapshot.binding.scope,ownerId:snapshot.binding.ownerId||accessOwnerUid,sourceId:snapshot.binding.id,objectId:`snapshot:${snapshot.binding.id}:${snapshot.period.start}:${snapshot.period.end}`,period:snapshot.period,view:'overview',filters:{},revision:snapshot.generatedAt},referenceId=financeReferenceKey(reference);
 await runTransaction(db,async transaction=>{transaction.set(doc(db,firestorePaths.financeReference(referenceId)),{schema:1,accessOwnerUid,reference,referenceId,factIds:facts.map(fact=>fact.id),updatedAt:snapshot.generatedAt},{merge:true});});return{referenceId,factCount:facts.length};
}
export async function readFinanceReference(referenceId:string,accessOwnerUid:string){if(!db)throw Error('firestore_unavailable');return runTransaction(db,async transaction=>{const snapshot=await transaction.get(doc(db,firestorePaths.financeReference(referenceId)));if(!snapshot.exists())throw Error('finance_reference_not_found');const value=snapshot.data();if(value.accessOwnerUid!==accessOwnerUid)throw Error('finance_reference_forbidden');return value.reference as FinanceReference;});}
export async function readFinanceObject(referenceId:string,accessOwnerUid:string){if(!db)throw Error('firestore_unavailable');return runTransaction(db,async transaction=>{const snapshot=await transaction.get(doc(db,firestorePaths.financeReference(referenceId)));if(!snapshot.exists())throw Error('finance_reference_not_found');const value=snapshot.data();if(value.accessOwnerUid!==accessOwnerUid)throw Error('finance_reference_forbidden');const ids=Array.isArray(value.factIds)?value.factIds.filter((id:unknown):id is string=>typeof id==='string').slice(0,250):[],facts=[] as FinanceFact[];for(const id of ids){const fact=await transaction.get(doc(db,firestorePaths.financeFact(id)));if(fact.exists()&&fact.data().accessOwnerUid===accessOwnerUid)facts.push(fact.data().fact as FinanceFact);}return{reference:value.reference as FinanceReference,facts};});}
export async function saveFinanceGoal(goal:FinanceGoal,accessOwnerUid:string){if(!db)throw Error('firestore_unavailable');validateGoal(goal);await runTransaction(db,async transaction=>{const reference=doc(db!,firestorePaths.financeFact(`goal:${accessOwnerUid}:${goal.id}`)),previous=await transaction.get(reference);if(previous.exists()&&Number(previous.data().goal?.revision)>=goal.revision)throw Error('finance_goal_revision_conflict');transaction.set(reference,{schema:1,accessOwnerUid,kind:'goal',goal,updatedAt:Date.now()},{merge:true});});}
export async function saveFinanceException(exception:FinanceException,accessOwnerUid:string){if(!db)throw Error('firestore_unavailable');await runTransaction(db,async transaction=>{const reference=doc(db!,firestorePaths.financeException(exception.id)),previous=await transaction.get(reference);if(previous.exists()&&Number(previous.data().exception?.revision)>=exception.revision)throw Error('finance_exception_revision_conflict');transaction.set(reference,{schema:1,accessOwnerUid,exception,updatedAt:Date.now()},{merge:true});});}
