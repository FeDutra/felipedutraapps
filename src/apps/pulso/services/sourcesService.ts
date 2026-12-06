import { pulsoRepository } from "./pulsoRepositoryInstance";
import { Source } from "../types/pulso.types";
import { eventsService } from "./eventsService";
import {defaultSourceMonitoring} from '../lib/sourceMonitoring';

export const sourcesService = {
  getAll: () => pulsoRepository.getSources(),
  getByArea: async (areaId: string) => {
    const all = await pulsoRepository.getSources();
    return all.filter(s => s.areaRef === areaId);
  },
  getByProject: async (projectId: string) => {
    const all = await pulsoRepository.getSources();
    return all.filter(s => s.projectRef === projectId);
  },
  update: async (id: string, data: Partial<Source>) => {
    const contextId=String(data.monitoring?.deliveryContextId||(data as Partial<Source>&{contextId?:string}).contextId||'').trim();
    const monitoring=data.monitoring||(contextId?defaultSourceMonitoring({id,name:data.name,system:data.system},contextId):undefined);
    const s = await pulsoRepository.saveSource({ ...data, ...(monitoring?{monitoring}:{}), id });
    await eventsService.createEvent({
      eventType: 'source_updated',
      entityType: 'source',
      entityRef: id,
      areaRef: s.areaRef,
      actorType: 'user',
      origin: 'manual',
      payloadSummary: `Fonte de dados atualizada: ${s.name}`
    });
    return s;
  }
};
