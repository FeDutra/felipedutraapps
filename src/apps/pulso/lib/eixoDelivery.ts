import type {EixoData} from './eixoControl';
/** Resolve identity from the canonical source, never from the current chat or last selection. */
export function resolveEixoDelivery(data:EixoData,target:{projectId?:string;taskId?:string}){
 const task=target.taskId?data.tasks.find(t=>t.id===target.taskId):undefined;
 if(target.taskId&&!task)throw Error('tarefa não localizada · nenhum destino foi aberto');
 if(task&&target.projectId&&task.project_id!==target.projectId)throw Error('tarefa não pertence ao projeto indicado · nenhum destino foi aberto');
 const project=data.projects.find(p=>p.id===(task?.project_id||target.projectId));
 if(!project)throw Error('projeto não localizado · nenhum destino foi aberto');
 const contextId=task?.pulso.contextId||project.pulso.contextId;
 return {task,project,contextId,ambiente:project.pulso.ambiente};
}
