export type Condition={field:string;operator:string;value?:string};
export type GraphStep={id:string;stepType:string;text?:string;delayType?:string;duration?:number;unit?:string;interval?:boolean;cases?:{id:string;operator:string;conditions:Condition[];timezone?:string}[];otherwiseId?:string;[key:string]:unknown};
export type GraphNode={id:string;type:string;position:{x:number;y:number};data:{name:string;isStartNode:boolean;details:{steps:GraphStep[];[key:string]:unknown};[key:string]:unknown};[key:string]:unknown};
export type GraphEdge={id:string;source:string;sourceHandle?:string;target:string;targetHandle?:string;[key:string]:unknown};
export type Graph={nodes:GraphNode[];edges:GraphEdge[]};
export type GraphOperation={type:string;[key:string]:unknown};
export type FilterField={field:string;schemaKind:string;optionSource:string;operators:string[]};
export function newId():string;
export function handles(node:GraphNode):{id:string;label:string}[];
export function createNode(type:string,id?:string,position?:{x:number;y:number},ids?:Record<string,string>):GraphNode;
export function applyGraphOperations(graph:Graph,ops:GraphOperation[],fields:FilterField[]):Graph;
export function validateGraph(graph:Graph):{valid:true;nodeCount:number;edgeCount:number};
export function simulateGraph(graph:Graph,values:Record<string,string>):{simulated:true;externalEffects:false;trace:{nodeId:string;type:string;label:string;matched?:boolean;handleId?:string;notSent?:boolean;notScheduled?:boolean}[]};

export function resolveGraphDraft<T extends {id:string;contextId:string;revision:string}>(current:T,saved:{base:T;ops:GraphOperation[];pending?:{id:string;payload:string}|null}|null):{base:T;ops:GraphOperation[];pending:{id:string;payload:string}|null;conflict:boolean};
