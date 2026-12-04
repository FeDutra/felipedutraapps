/**
 * @file firestorePaths.ts
 * @description Centralized Firestore path builders for the PULSO workspace.
 */

const WORKSPACE_ID = process.env.NEXT_PUBLIC_PULSO_WORKSPACE_ID || 'felipe_dutra';
const BASE_PATH = `workspaces/${WORKSPACE_ID}`;

export const firestorePaths = {
  areas: () => `${BASE_PATH}/pulso_areas`,
  area: (id: string) => `${BASE_PATH}/pulso_areas/${id}`,
  
  projects: () => `${BASE_PATH}/pulso_projects`,
  project: (id: string) => `${BASE_PATH}/pulso_projects/${id}`,
  
  inboxItems: () => `${BASE_PATH}/pulso_inbox_items`,
  inboxItem: (id: string) => `${BASE_PATH}/pulso_inbox_items/${id}`,
  
  tasks: () => `${BASE_PATH}/pulso_tasks`,
  task: (id: string) => `${BASE_PATH}/pulso_tasks/${id}`,
  
  decisions: () => `${BASE_PATH}/pulso_decisions`,
  decision: (id: string) => `${BASE_PATH}/pulso_decisions/${id}`,
  
  notes: () => `${BASE_PATH}/pulso_notes`,
  note: (id: string) => `${BASE_PATH}/pulso_notes/${id}`,
  
  meetings: () => `${BASE_PATH}/pulso_meetings`,
  meeting: (id: string) => `${BASE_PATH}/pulso_meetings/${id}`,
  
  alerts: () => `${BASE_PATH}/pulso_alerts`,
  alert: (id: string) => `${BASE_PATH}/pulso_alerts/${id}`,

  logs: () => `${BASE_PATH}/pulso_logs`,
  log: (id: string) => `${BASE_PATH}/pulso_logs/${id}`,

  routines: () => `${BASE_PATH}/pulso_routines`,
  routine: (id: string) => `${BASE_PATH}/pulso_routines/${id}`,

  agents: () => `${BASE_PATH}/pulso_agents`,
  agent: (id: string) => `${BASE_PATH}/pulso_agents/${id}`,

  sources: () => `${BASE_PATH}/pulso_sources`,
  source: (id: string) => `${BASE_PATH}/pulso_sources/${id}`,

  people: () => `${BASE_PATH}/pulso_people`,
  person: (id: string) => `${BASE_PATH}/pulso_people/${id}`,

  syncJobs: () => `${BASE_PATH}/pulso_sync_jobs`,
  syncJob: (id: string) => `${BASE_PATH}/pulso_sync_jobs/${id}`,

  ingestionEvents: () => `${BASE_PATH}/pulso_ingestion_events`,
  ingestionEvent: (id: string) => `${BASE_PATH}/pulso_ingestion_events/${id}`,

  financeFacts: () => `${BASE_PATH}/pulso_finance_facts`,
  financeFact: (id: string) => `${BASE_PATH}/pulso_finance_facts/${id}`,
  financeExceptions: () => `${BASE_PATH}/pulso_finance_exceptions`,
  financeException: (id: string) => `${BASE_PATH}/pulso_finance_exceptions/${id}`,
  financeReferences: () => `${BASE_PATH}/pulso_finance_references`,
  financeReference: (id: string) => `${BASE_PATH}/pulso_finance_references/${id}`,
  financeCursors: () => `${BASE_PATH}/pulso_finance_cursors`,
  financeCursor: (id: string) => `${BASE_PATH}/pulso_finance_cursors/${id}`,

  adminRecords: () => `${BASE_PATH}/pulso_admin_records`,
  adminRecord: (id: string) => `${BASE_PATH}/pulso_admin_records/${id}`,

  events: () => `${BASE_PATH}/pulso_events`,
  event: (id: string) => `${BASE_PATH}/pulso_events/${id}`,

  requests: () => `${BASE_PATH}/pulso_requests`,
  request: (id: string) => `${BASE_PATH}/pulso_requests/${id}`,

  customContexts: () => `${BASE_PATH}/pulso_custom_contexts`,
  customContext: (id: string) => `${BASE_PATH}/pulso_custom_contexts/${id}`,

  /** v2: Session entities — replace pulso_custom_contexts as the source of truth */
  sessions: () => `${BASE_PATH}/pulso_sessions`,
  session: (id: string) => `${BASE_PATH}/pulso_sessions/${id}`,

  /** PULSO Correspondência */
  correspondenceSubscribers: () => `${BASE_PATH}/correspondence_subscribers`,
  correspondenceSubscriber: (id: string) => `${BASE_PATH}/correspondence_subscribers/${id}`,

  /** Downloads do EP Pulsão iniciados em musicaocre.com.br */
  musicOcreDownloads: () => `${BASE_PATH}/music_ocre_downloads`,
  musicOcreDownload: (id: string) => `${BASE_PATH}/music_ocre_downloads/${id}`,

  /** Conversas iniciadas na presença pública de Lótus em felipedutra.com */
  publicConversations: () => `${BASE_PATH}/public_conversations`,
  publicConversation: (id: string) => `${BASE_PATH}/public_conversations/${id}`,
  publicConversationRequests: (id: string) => `${BASE_PATH}/public_conversations/${id}/requests`,

  /**
   * Sanitized operational projections produced by the PULSO Operator Bridge.
   * Secrets and Gateway credentials must never be written to these documents.
   */
  operatorApprovals: () => `${BASE_PATH}/pulso_operator_approvals`,
  operatorApproval: (id: string) => `${BASE_PATH}/pulso_operator_approvals/${id}`,
  operatorRuntime: () => `${BASE_PATH}/pulso_operator_runtime`,
  operatorRuntimeState: () => `${BASE_PATH}/pulso_operator_runtime/current`,

  meta: () => `${BASE_PATH}/pulso_meta`,
  seedStatus: (version: string) => `${BASE_PATH}/pulso_meta/seed_${version}`
};
