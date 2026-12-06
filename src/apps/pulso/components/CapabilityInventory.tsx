'use client';
import React from'react';
import{capabilitiesForBench,capabilityStateLabel}from'../lib/capabilityInventory';

export function CapabilityInventory({bench}:{bench:'vinculo'|'trama'|'vetor'|'forja'|'studio'}){return <div aria-label={'inventário de capacidades '+bench} className="space-y-5">{capabilitiesForBench(bench).map(item=><section key={item.id} data-capability-state={item.state}><h3 className="text-[10px] tracking-widest opacity-55">{item.label.toUpperCase()}</h3><p className="text-xs mt-2">{capabilityStateLabel(item.state)}</p><p className="text-xs opacity-55 my-2">{item.evidence}</p><p className="text-[10px] opacity-40">escopo · {item.scope}<br/>próxima prova · {item.next}</p></section>)}</div>}
