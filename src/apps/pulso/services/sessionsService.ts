import {getClientProfile,isolatedProfile} from '../lib/clientProfiles';
import {clientAccessRequest} from './clientAccessApi';
import { pulsoRepository } from "./pulsoRepositoryInstance";
import { Session } from "../types/pulso.types";
import { normalizeAmbientes, type AmbienteId } from '../lib/ambientes';

/**
 * @file sessionsService.ts
 * @description Domain service for managing Pulso sessions (v2).
 * Sessions are the primary unit of context separation in the Lótus Live chat.
 * Each session holds an independent conversation with its own OpenClaw session key.
 */

export const sessionsService = {
  /**
   * Returns all non-archived sessions, ordered by createdAt ascending.
   */
  getAll: async (): Promise<Session[]> => {
    if(isolatedProfile(getClientProfile())){const result=await clientAccessRequest<{sessions:Session[]}>('/api/pulso/client-sessions',{action:'list',profileId:getClientProfile().id});return result.sessions;}
    return pulsoRepository.getSessions();
  },

  /**
   * Creates a new session.
   * The openclawSessionKey is auto-generated from the id if not provided.
   */
  createSession: async (data: {
    label: string;
    originAmbiente?: AmbienteId;
    ambienteIds?: AmbienteId[];
    areaId?: string | null;
    subareaId?: string;
    id?: string;
    isDefault?: boolean;
    runtimeStatus?: 'pending' | 'bootstrapping' | 'ready' | 'error' | 'disabled' | 'migrating';
  }): Promise<Session> => {
    const id = data.id || `sess_${Date.now()}`;
    const openclawSessionKey = `agent:main:pulso:${id}`;
    return pulsoRepository.saveSession({
      id,
      label: data.label,
      ...(data.originAmbiente ? { originAmbiente: data.originAmbiente } : {}),
      ambienteIds: normalizeAmbientes(data.ambienteIds),
      areaId: data.areaId ?? null,
      subareaId: data.subareaId,
      openclawSessionKey,
      isDefault: data.isDefault ?? false,
      runtimeStatus: data.runtimeStatus ?? 'pending',
      errorMessage: null,
      fallbackAllowed: false,
      bootstrapVersion: '1.0.0',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  },

  /**
   * Renames a session.
   */
  renameSession: async (id: string, label: string): Promise<Session> => {
    return pulsoRepository.updateSession(id, { label, updatedAt: new Date() });
  },

  setAmbientes: async (id: string, ids: AmbienteId[]): Promise<Session> => {
    return pulsoRepository.updateSession(id, { ambienteIds: normalizeAmbientes(ids), updatedAt: new Date() });
  },

  /**
   * Soft-archives a session (removes from active list).
   */
  archiveSession: async (id: string): Promise<Session> => {
    return pulsoRepository.archiveSession(id);
  },

  /**
   * Records user activity without marking the session as having a new incoming
   * message. Unread state is driven exclusively by real Lótus responses.
   */
  touchSession: async (id: string): Promise<void> => {
    const now = new Date();
    await pulsoRepository.updateSession(id, {
      updatedAt: now,
      lastActivatedAt: now,
    }).catch(err => console.warn('[sessionsService] touchSession failed:', err));
  },

  /** Records an explicit open/focus without fabricating message activity. */
  activateSession: async (id: string): Promise<void> => {
    await pulsoRepository.updateSession(id, {
      lastActivatedAt: new Date(),
    }).catch(err => console.warn('[sessionsService] activateSession failed:', err));
  },
};
