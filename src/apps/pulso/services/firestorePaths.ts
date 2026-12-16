import {getClientProfile,sharedOwnerEnvironment} from '../lib/clientProfiles';
/**
 * @file firestorePaths.ts
 * @description Centralized Firestore path builders for the PULSO workspace.
 */

const WORKSPACE_ID = process.env.NEXT_PUBLIC_PULSO_WORKSPACE_ID || 'felipe_dutra';
const BASE_PATH = `workspaces/${WORKSPACE_ID}`;
const scopedBase=()=>getClientProfile().kind==='owner'||sharedOwnerEnvironment()?BASE_PATH:`${BASE_PATH}/pulso_client_profiles/${getClientProfile().id}`;
const conversationBase=()=>getClientProfile().kind==='personal'&&!sharedOwnerEnvironment()?scopedBase():BASE_PATH;

export const firestorePaths = {
  areas: () => `${conversationBase()}/pulso_areas`,
  area: (id: string) => `${conversationBase()}/pulso_areas/${id}`,
  
  projects: () => `${scopedBase()}/pulso_projects`,
  project: (id: string) => `${scopedBase()}/pulso_projects/${id}`,
  
  inboxItems: () => `${scopedBase()}/pulso_inbox_items`,
  inboxItem: (id: string) => `${scopedBase()}/pulso_inbox_items/${id}`,
  
  tasks: () => `${scopedBase()}/pulso_tasks`,
  task: (id: string) => `${scopedBase()}/pulso_tasks/${id}`,
  
  decisions: () => `${scopedBase()}/pulso_decisions`,
  decision: (id: string) => `${scopedBase()}/pulso_decisions/${id}`,
  
  notes: () => `${scopedBase()}/pulso_notes`,
  note: (id: string) => `${scopedBase()}/pulso_notes/${id}`,
  
  meetings: () => `${scopedBase()}/pulso_meetings`,
  meeting: (id: string) => `${scopedBase()}/pulso_meetings/${id}`,
  
  alerts: () => `${scopedBase()}/pulso_alerts`,
  alert: (id: string) => `${scopedBase()}/pulso_alerts/${id}`,

  logs: () => `${scopedBase()}/pulso_logs`,
  log: (id: string) => `${scopedBase()}/pulso_logs/${id}`,

  routines: () => `${scopedBase()}/pulso_routines`,
  routine: (id: string) => `${scopedBase()}/pulso_routines/${id}`,

  agents: () => `${BASE_PATH}/pulso_agents`,
  agent: (id: string) => `${BASE_PATH}/pulso_agents/${id}`,

  sources: () => `${scopedBase()}/pulso_sources`,
  source: (id: string) => `${scopedBase()}/pulso_sources/${id}`,

  people: () => `${scopedBase()}/pulso_people`,
  person: (id: string) => `${scopedBase()}/pulso_people/${id}`,

  syncJobs: () => `${scopedBase()}/pulso_sync_jobs`,
  syncJob: (id: string) => `${scopedBase()}/pulso_sync_jobs/${id}`,

  ingestionEvents: () => `${scopedBase()}/pulso_ingestion_events`,
  ingestionEvent: (id: string) => `${scopedBase()}/pulso_ingestion_events/${id}`,

  financeFacts: () => `${scopedBase()}/pulso_finance_facts`,
  financeFact: (id: string) => `${scopedBase()}/pulso_finance_facts/${id}`,
  financeExceptions: () => `${scopedBase()}/pulso_finance_exceptions`,
  financeException: (id: string) => `${scopedBase()}/pulso_finance_exceptions/${id}`,
  financeReferences: () => `${scopedBase()}/pulso_finance_references`,
  financeReference: (id: string) => `${scopedBase()}/pulso_finance_references/${id}`,
  financeCursors: () => `${scopedBase()}/pulso_finance_cursors`,
  financeCursor: (id: string) => `${scopedBase()}/pulso_finance_cursors/${id}`,

  adminRecords: () => `${scopedBase()}/pulso_admin_records`,
  adminRecord: (id: string) => `${scopedBase()}/pulso_admin_records/${id}`,

  events: () => `${scopedBase()}/pulso_events`,
  event: (id: string) => `${scopedBase()}/pulso_events/${id}`,

  requests: () => `${conversationBase()}/pulso_requests`,
  request: (id: string) => `${conversationBase()}/pulso_requests/${id}`,

  customContexts: () => `${scopedBase()}/pulso_custom_contexts`,
  customContext: (id: string) => `${scopedBase()}/pulso_custom_contexts/${id}`,

  /** v2: Session entities — replace pulso_custom_contexts as the source of truth */
  sessions: () => `${conversationBase()}/pulso_sessions`,
  session: (id: string) => `${conversationBase()}/pulso_sessions/${id}`,
  contextStates: () => `${conversationBase()}/pulso_context_states`,
  contextState: (id: string) => `${conversationBase()}/pulso_context_states/${id}`,

  /** PULSO Correspondência */
  correspondenceSubscribers: () => `${scopedBase()}/correspondence_subscribers`,
  correspondenceSubscriber: (id: string) => `${scopedBase()}/correspondence_subscribers/${id}`,

  /** Downloads do EP Pulsão iniciados em musicaocre.com.br */
  musicOcreDownloads: () => `${scopedBase()}/music_ocre_downloads`,
  musicOcreDownload: (id: string) => `${scopedBase()}/music_ocre_downloads/${id}`,

  /** Conversas iniciadas na presença pública de Lótus em felipedutra.com */
  publicConversations: () => `${scopedBase()}/public_conversations`,
  publicConversation: (id: string) => `${scopedBase()}/public_conversations/${id}`,
  publicConversationRequests: (id: string) => `${scopedBase()}/public_conversations/${id}/requests`,

  /**
   * Sanitized operational projections produced by the PULSO Operator Bridge.
   * Secrets and Gateway credentials must never be written to these documents.
   */
  operatorApprovals: () => `${BASE_PATH}/pulso_operator_approvals`,
  operatorApproval: (id: string) => `${BASE_PATH}/pulso_operator_approvals/${id}`,
  operatorRuntime: () => `${BASE_PATH}/pulso_operator_runtime`,
  operatorRuntimeState: () => `${BASE_PATH}/pulso_operator_runtime/current`,

  meta: () => `${scopedBase()}/pulso_meta`,
  seedStatus: (version: string) => `${scopedBase()}/pulso_meta/seed_${version}`
};
