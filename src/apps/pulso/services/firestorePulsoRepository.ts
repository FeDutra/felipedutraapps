import {ownerSharedEnvironmentMetadata} from '../lib/personalProfileScope';
import {memberReadConstraints} from './memberQuery';
import {clientAccessRequest} from './clientAccessApi';
import {sanitizeForFirestore} from '../lib/firestorePayload';
import {getClientProfile,recordInClientProfile,clientProfileContext,isolatedProfile,personalProfile,canonicalRecordProfileId,sharedOwnerEnvironment,getClientProfileAmbiente} from '../lib/clientProfiles';
import { 
  runTransaction,
  collection, 
  getDocs, 
  getDoc, 
  getDocFromServer,
  doc, 
  setDoc, 
  updateDoc, 
  query, 
  orderBy, 
  limit, 
  writeBatch,
  Timestamp,
  serverTimestamp,
  where,
  or
} from "firebase/firestore";
import { db } from "@/shared/lib/firebase/client";
import { IPulsoRepository } from "./pulsoRepository";
import { firestorePaths } from "./firestorePaths";
import { 
  Area, Project, InboxItem, Task, Decision, 
  Routine, Agent, Source, Alert, Log, Person, SyncJob,
  PulsoEvent, IngestionEvent, PulsoRequest, Note, Meeting, Session
} from "../types/pulso.types";




/**
 * @class FirestorePulsoRepository
 * @description Production repository using Google Firestore.
 */
export class FirestorePulsoRepository implements IPulsoRepository {
  
  private toData<T>(doc: any): T {
    const data = doc.data();
    if (!data) return { id: doc.id } as T;
    // Convert Firestore Timestamps back to JS Dates for the app
    Object.keys(data).forEach(key => {
      if (data[key] instanceof Timestamp) {
        data[key] = data[key].toDate();
      }
    });
    return { ...data, id: doc.id } as T;
  }

  /**
   * Runs a query with orderBy fallback for missing indices
   */
  private async runResilientQuery<T>(
    colRef: any,
    baseConstraints: any[],
    limitCount: number
  ): Promise<T[]> {
    try {
      const q = query(colRef, ...baseConstraints, orderBy("createdAt", "desc"), limit(limitCount));
      const snap = await getDocs(q);
      return snap.docs.map(d => this.toData<T>(d));
    } catch (error: any) {
      const isIndexError = error.code === 'failed-precondition' || error.message?.includes('index');
      
      if (isIndexError) {
        console.warn(`Firestore: Query missing index for ${colRef.path}. Falling back to un-ordered query.`);
        const qSimple = query(colRef, ...baseConstraints); // No limit during Firestore query
        const snapSimple = await getDocs(qSimple);
        const results = snapSimple.docs.map(d => this.toData<T>(d));
        
        // Manual sort in memory
        const sorted = results.sort((a: any, b: any) => {
          const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
          const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
          return dateB - dateA;
        });
        return sorted.slice(0, limitCount);
      }
      throw error;
    }
  }

  async getAreas() {
    const profile=getClientProfile(),col=collection(db!, firestorePaths.areas());
    const snap = await getDocs(isolatedProfile(profile)?query(col,...memberReadConstraints(profile)):col);
    return snap.docs.map(d => this.toData<Area>(d)).filter(a=>recordInClientProfile(a));
  }

  async getAreaById(id: string) {
    const snap = await getDoc(doc(db!, firestorePaths.area(id)));
    return snap.exists() ? this.toData<Area>(snap) : undefined;
  }

  async saveArea(area: Partial<Area>) {
    const id = area.id || `area_${Date.now()}`;
    const data = { 
      ...area, 
      ...ownerSharedEnvironmentMetadata(getClientProfile(),area),
      profileId: canonicalRecordProfileId(),
      ...(personalProfile()&&!sharedOwnerEnvironment()?{personalScope:true,personalOwnerUid:getClientProfile().primaryUid}:{}),
      ...(sharedOwnerEnvironment()?{ambienteIds:area.ambienteIds?.length?area.ambienteIds:[getClientProfileAmbiente()],originAmbiente:(area as Partial<Area>&{originAmbiente?:string}).originAmbiente||getClientProfileAmbiente(),sharedWithPersonalNati:true,sharedPersonalProfileIds:['nati']}:{}),
      id, 
      updatedAt: serverTimestamp(),
      createdAt: area.createdAt || serverTimestamp() 
    };
    await setDoc(doc(db!, firestorePaths.area(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async getProjects() {
    const snap = await getDocs(collection(db!, firestorePaths.projects()));
    return snap.docs.map(d => this.toData<Project>(d));
  }

  async getProjectById(id: string) {
    const snap = await getDoc(doc(db!, firestorePaths.project(id)));
    return snap.exists() ? this.toData<Project>(snap) : undefined;
  }

  async saveProject(project: Partial<Project>) {
    const id = project.id || `proj_${Date.now()}`;
    const data = { 
      ...project, 
      id, 
      updatedAt: serverTimestamp(),
      createdAt: project.createdAt || serverTimestamp()
    };
    await setDoc(doc(db!, firestorePaths.project(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async getInboxItems() {
    const q = query(
      collection(db!, firestorePaths.inboxItems()), 
      where("archived", "==", false),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.toData<InboxItem>(d));
  }

  async getInboxItemById(id: string) {
    const snap = await getDoc(doc(db!, firestorePaths.inboxItem(id)));
    return snap.exists() ? this.toData<InboxItem>(snap) : undefined;
  }

  async saveInboxItem(item: Partial<InboxItem>) {
    const id = item.id || `inbox_${Date.now()}`;
    const data = { 
      ...item, 
      id, 
      status: item.status || 'new',
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp() 
    };
    await setDoc(doc(db!, firestorePaths.inboxItem(id)), data);
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async updateInboxItem(id: string, data: Partial<InboxItem>) {
    const ref = doc(db!, firestorePaths.inboxItem(id));
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<InboxItem>(snap);
  }

  async getTasks(includeArchived?: boolean) {
    const col = collection(db!, firestorePaths.tasks());
    const constraints: any[] = [...memberReadConstraints()];
    if (!includeArchived) {
      constraints.push(where("archived", "==", false));
    }
    const q = constraints.length > 0 ? query(col, ...constraints) : query(col);
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.toData<Task>(d));
  }

  async saveTask(task: Partial<Task>, expectedUpdatedAt?: number) {
    const ref = task.id ? doc(db!, firestorePaths.task(task.id)) : doc(collection(db!, firestorePaths.tasks()));
    await runTransaction(db!, async transaction => {
      const previous = await transaction.get(ref);
      const prior = previous.data();
      if (expectedUpdatedAt !== undefined && (!previous.exists() || prior?.archived || Math.floor(prior?.updatedAt?.toMillis()) !== expectedUpdatedAt)) {
        throw new Error('a tarefa mudou na fonte · copie sua edição, descarte e atualize antes de reaplicar');
      }
      transaction.set(ref, sanitizeForFirestore({
        ...task, id: ref.id,
        archived: task.archived ?? prior?.archived ?? false,
        updatedAt: serverTimestamp(),
        createdAt: prior?.createdAt || task.createdAt || serverTimestamp(),
      }), { merge: true });
    });
    return this.toData<Task>(await getDocFromServer(ref));
  }

  async getDecisions() {
    const q = query(
      collection(db!, firestorePaths.decisions()),
      where("archived", "==", false)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.toData<Decision>(d));
  }

  async saveDecision(decision: Partial<Decision>) {
    const id = decision.id || `decision_${Date.now()}`;
    const data = { 
      ...decision, 
      id, 
      archived: false,
      updatedAt: serverTimestamp(),
      createdAt: decision.createdAt || serverTimestamp()
    };
    await setDoc(doc(db!, firestorePaths.decision(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async saveNote(note: any) {
    const id = note.id || `note_${Date.now()}`;
    await setDoc(doc(db!, firestorePaths.note(id)), { ...note, id, updatedAt: serverTimestamp() }, { merge: true });
    return { ...note, id };
  }

  async saveMeeting(meeting: any) {
    const id = meeting.id || `meeting_${Date.now()}`;
    await setDoc(doc(db!, firestorePaths.meeting(id)), { ...meeting, id, updatedAt: serverTimestamp() }, { merge: true });
    return { ...meeting, id };
  }

  async getAlerts() {
    const q = query(
      collection(db!, firestorePaths.alerts()),
      where("status", "==", "open")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.toData<Alert>(d));
  }

  async getLogs(limitCount = 10) {
    const q = query(collection(db!, firestorePaths.logs()), orderBy("createdAt", "desc"), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map(d => this.toData<Log>(d));
  }

  async getSyncJobs() {
    const snap = await getDocs(collection(db!, firestorePaths.syncJobs()));
    return snap.docs.map(d => this.toData<SyncJob>(d));
  }

  async saveAlert(alert: Partial<Alert>) {
    const id = alert.id || `alert_${Date.now()}`;
    const data = { 
      ...alert, 
      id, 
      updatedAt: serverTimestamp(),
      createdAt: alert.createdAt || serverTimestamp()
    };
    await setDoc(doc(db!, firestorePaths.alert(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async updateAlert(id: string, data: Partial<Alert>) {
    const ref = doc(db!, firestorePaths.alert(id));
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<Alert>(snap);
  }

  async saveLog(log: Partial<Log>) {
    const id = log.id || `log_${Date.now()}`;
    const data = { ...log, id, createdAt: serverTimestamp() };
    await setDoc(doc(db!, firestorePaths.log(id)), data);
    return { ...data, createdAt: new Date() } as any;
  }

  async saveSyncJob(job: Partial<SyncJob>) {
    const id = job.id || `sync_${Date.now()}`;
    const data = { ...job, id, updatedAt: serverTimestamp() };
    await setDoc(doc(db!, firestorePaths.syncJob(id)), data, { merge: true });
    return { ...data, updatedAt: new Date() } as any;
  }

  async updateSyncJob(id: string, data: Partial<SyncJob>) {
    const ref = doc(db!, firestorePaths.syncJob(id));
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<SyncJob>(snap);
  }

  async getRoutines() {
    const snap = await getDocs(collection(db!, firestorePaths.routines()));
    return snap.docs.map(d => this.toData<Routine>(d));
  }

  async getAgents() {
    const snap = await getDocs(collection(db!, firestorePaths.agents()));
    return snap.docs.map(d => this.toData<Agent>(d));
  }

  async saveRoutine(routine: Partial<Routine>) {
    const id = routine.id || `routine_${Date.now()}`;
    await setDoc(doc(db!, firestorePaths.routine(id)), { ...routine, id, updatedAt: serverTimestamp() }, { merge: true });
    return { ...routine, id } as any;
  }

  async updateRoutine(id: string, data: Partial<Routine>) {
    const ref = doc(db!, firestorePaths.routine(id));
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<Routine>(snap);
  }

  async saveAgent(agent: Partial<Agent>) {
    const id = agent.id || `agent_${Date.now()}`;
    await setDoc(doc(db!, firestorePaths.agent(id)), { ...agent, id, updatedAt: serverTimestamp() }, { merge: true });
    return { ...agent, id } as any;
  }

  async updateAgent(id: string, data: Partial<Agent>) {
    const ref = doc(db!, firestorePaths.agent(id));
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<Agent>(snap);
  }

  async getPeople() {
    const snap = await getDocs(collection(db!, firestorePaths.people()));
    return snap.docs.map(d => this.toData<Person>(d));
  }

  async getSources() {
    const snap = await getDocs(collection(db!, firestorePaths.sources()));
    return snap.docs.map(d => this.toData<Source>(d));
  }

  async savePerson(person: Partial<Person>) {
    const id = person.id || `person_${Date.now()}`;
    const data = { 
      ...person, 
      id, 
      updatedAt: serverTimestamp(),
      createdAt: person.createdAt || serverTimestamp()
    };
    await setDoc(doc(db!, firestorePaths.person(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async saveSource(source: Partial<Source>) {
    const id = source.id || `source_${Date.now()}`;
    const data = { 
      ...source, 
      id, 
      updatedAt: serverTimestamp(),
      createdAt: source.createdAt || serverTimestamp()
    };
    await setDoc(doc(db!, firestorePaths.source(id)), data, { merge: true });
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  async convertInboxItem(id: string, targetType: string, entityData: any) {
    const batch = writeBatch(db!);
    
    // 1. Create the new entity
    let collectionPath = '';
    switch(targetType) {
      case 'task': collectionPath = firestorePaths.tasks(); break;
      case 'decision': collectionPath = firestorePaths.decisions(); break;
      case 'note': collectionPath = firestorePaths.notes(); break;
      case 'meeting': collectionPath = firestorePaths.meetings(); break;
      case 'potential_project': collectionPath = firestorePaths.projects(); break;
    }

    const entityRef = doc(db!, collectionPath, entityData.id);
    batch.set(entityRef, { 
      ...entityData, 
      createdAt: serverTimestamp(), 
      updatedAt: serverTimestamp() 
    });

    // 2. Update the inbox item
    const inboxRef = doc(db!, firestorePaths.inboxItem(id));
    batch.update(inboxRef, {
      status: 'converted',
      convertedToRef: entityData.id,
      convertedToType: targetType,
      updatedAt: serverTimestamp()
    });

    await batch.commit();
    
    const updatedItemSnap = await getDoc(inboxRef);
    return { item: this.toData<InboxItem>(updatedItemSnap), entity: entityData };
  }

  // --- Stage 6: Protocol & Events ---

  async getEvents(limitCount = 20) {
    return this.runResilientQuery<PulsoEvent>(
      collection(db!, firestorePaths.events()),
      [where("archived", "==", false)],
      limitCount
    );
  }

  async saveEvent(event: Partial<PulsoEvent>) {
    const id = event.id || `event_${Date.now()}`;
    const data = { 
      ...event, 
      id, 
      archived: false,
      createdAt: serverTimestamp(),
      outboxStatus: event.outboxStatus || 'pending'
    };
    await setDoc(doc(db!, firestorePaths.event(id)), data);
    return { ...data, createdAt: new Date() } as any;
  }

  async updateEvent(id: string, data: Partial<PulsoEvent>) {
    const ref = doc(db!, firestorePaths.event(id));
    await updateDoc(ref, { ...data });
    const snap = await getDoc(ref);
    return this.toData<PulsoEvent>(snap);
  }

  async getEventsByArea(areaId: string, limitCount = 20) {
    return this.runResilientQuery<PulsoEvent>(
      collection(db!, firestorePaths.events()),
      [where("areaRef", "==", areaId)],
      limitCount
    );
  }

  async getEventsByProject(projectId: string, limitCount = 20) {
    return this.runResilientQuery<PulsoEvent>(
      collection(db!, firestorePaths.events()),
      [where("projectRef", "==", projectId)],
      limitCount
    );
  }

  async getIngestionEvents() {
    return this.runResilientQuery<IngestionEvent>(
      collection(db!, firestorePaths.ingestionEvents()),
      [where("archived", "==", false)],
      50
    );
  }

  async saveIngestionEvent(event: Partial<IngestionEvent>) {
    const id = event.id || `ingest_${Date.now()}`;
    const data = { 
      ...event, 
      id, 
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ingestionStatus: event.ingestionStatus || 'received'
    };
    await setDoc(doc(db!, firestorePaths.ingestionEvent(id)), data);
    return { ...data, createdAt: new Date(), updatedAt: new Date() } as any;
  }

  updateIngestionEvent(id: string, data: Partial<IngestionEvent>) {
    const ref = doc(db!, firestorePaths.ingestionEvent(id));
    return updateDoc(ref, { ...data, updatedAt: serverTimestamp() }).then(() => this.toData<IngestionEvent>({ id, data }));
  }

  async findIngestionEventByKeys(eventId?: string, dedupeKey?: string): Promise<IngestionEvent | undefined> {
    if (!eventId && !dedupeKey) return undefined;
    
    let q;
    if (eventId && dedupeKey) {
      q = query(
        collection(db!, firestorePaths.ingestionEvents()), 
        or(where("event_id", "==", eventId), where("dedupe_key", "==", dedupeKey)),
        limit(1)
      );
    } else if (eventId) {
      q = query(
        collection(db!, firestorePaths.ingestionEvents()), 
        where("event_id", "==", eventId),
        limit(1)
      );
    } else {
      q = query(
        collection(db!, firestorePaths.ingestionEvents()), 
        where("dedupe_key", "==", dedupeKey!),
        limit(1)
      );
    }
    
    const snap = await getDocs(q);
    return snap.empty ? undefined : this.toData<IngestionEvent>(snap.docs[0]);
  }

  async getSeedStatus(version: string) {
    const snap = await getDoc(doc(db!, firestorePaths.seedStatus(version)));
    return snap.exists();
  }

  async markSeedComplete(version: string) {
    await setDoc(doc(db!, firestorePaths.seedStatus(version)), { 
      completedAt: serverTimestamp(),
      version 
    });
  }

  // --- Requests ---

  async getRawRequests(limitCount = 20) {
    if(getClientProfile().runtimeAccess==='blocked')return [];
    const qSimple = query(collection(db!, firestorePaths.requests()), ...memberReadConstraints(), limit(limitCount));
    const snapSimple = await getDocs(qSimple);
    return snapSimple.docs.map(d => ({ ...d.data(), id: d.id })).filter(r=>recordInClientProfile(r));
  }

  async getRequests(limitCount = 20, includeArchived?: boolean) {
    if(getClientProfile().runtimeAccess==='blocked')return [];
    console.log('FirestorePulsoRepository: getRequests called with limitCount:', limitCount, 'includeArchived:', includeArchived, 'Path:', firestorePaths.requests());
    const constraints: any[] = [...memberReadConstraints()];
    if (!includeArchived) {
      constraints.push(where("archived", "==", false));
    }
    try {
      const q = query(collection(db!, firestorePaths.requests()), ...constraints, orderBy("requestedAt", "desc"), limit(limitCount));
      const snap = await getDocs(q);
      const docs = snap.docs.map(d => this.toData<PulsoRequest>(d)).filter(r=>recordInClientProfile(r));
      console.log('FirestorePulsoRepository: getRequests successfully fetched', docs.length, 'documents with index query');
      return docs;
    } catch (error: any) {
      console.warn('FirestorePulsoRepository: getRequests index query failed, falling back to simple query. Error:', error);
      const qSimple = query(collection(db!, firestorePaths.requests()), ...constraints); // No limit during Firestore query
      const snapSimple = await getDocs(qSimple);
      const results = snapSimple.docs.map(d => this.toData<PulsoRequest>(d)).filter(r=>recordInClientProfile(r));
      console.log('FirestorePulsoRepository: getRequests successfully fetched', results.length, 'documents with simple fallback query');
      const sorted = results.sort((a: any, b: any) => {
        const tA = a.requestedAt?.getTime?.() || (a as any).createdAt?.getTime?.() || a.updatedAt?.getTime?.() || 0;
        const tB = b.requestedAt?.getTime?.() || (b as any).createdAt?.getTime?.() || b.updatedAt?.getTime?.() || 0;
        return tB - tA;
      });
      return sorted.slice(0, limitCount);
    }
  }

  async getPendingRequests() {
    if(getClientProfile().runtimeAccess==='blocked')return [];
    const constraints = [...memberReadConstraints(),where("status", "in", ["requested", "accepted", "running", "needs_approval", "needs_clarification"])];
    try {
      const q = query(collection(db!, firestorePaths.requests()), ...constraints, orderBy("requestedAt", "desc"), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map(d => this.toData<PulsoRequest>(d)).filter(r=>recordInClientProfile(r));
    } catch (error: any) {
      const qSimple = query(collection(db!, firestorePaths.requests()), ...constraints); // No limit during query
      const snapSimple = await getDocs(qSimple);
      const results = snapSimple.docs.map(d => this.toData<PulsoRequest>(d)).filter(r=>recordInClientProfile(r));
      const sorted = results.sort((a: any, b: any) => {
        const tA = a.requestedAt?.getTime?.() || (a as any).createdAt?.getTime?.() || a.updatedAt?.getTime?.() || 0;
        const tB = b.requestedAt?.getTime?.() || (b as any).createdAt?.getTime?.() || b.updatedAt?.getTime?.() || 0;
        return tB - tA;
      });
      return sorted.slice(0, 50);
    }
  }

  async saveRequest(request: Partial<PulsoRequest>) {
    const id = request.id || `req_${Date.now()}`;
    const cleanData = sanitizeForFirestore(request);

    const data = sanitizeForFirestore({ 
      ...cleanData, 
      profileId: canonicalRecordProfileId(),
      clientProfile: clientProfileContext(),
      id, 
      status: request.status || 'requested',
      archived: false,
      createdAt: (request as any).createdAt || serverTimestamp(),
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp() 
    });
    
    console.log('FirestorePulsoRepository: Attempting saveRequest with ID:', id, 'Path:', firestorePaths.request(id), 'Data:', data);
    try {
      await setDoc(doc(db!, firestorePaths.request(id)), data);
      console.log('FirestorePulsoRepository: Successfully wrote document:', id);
    } catch (err) {
      console.error('FirestorePulsoRepository: Error in setDoc for saveRequest:', err);
      throw err;
    }
    return { ...data, requestedAt: new Date(), updatedAt: new Date() } as any;
  }

  async updateRequest(id: string, data: Partial<PulsoRequest>) {
    const ref = doc(db!, firestorePaths.request(id));
    const cleanData = sanitizeForFirestore(data);
    await updateDoc(ref, { ...cleanData, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<PulsoRequest>(snap);
  }

  async getRequest(id: string, options?: { server?: boolean }): Promise<PulsoRequest | undefined> {
    const ref = doc(db!, firestorePaths.request(id));
    // Model/account switching needs the authoritative worker result. In the
    // Tauri WebView, getDoc may keep returning the locally queued request even
    // after the runtime adapter has completed it on the server.
    const snap = options?.server ? await getDocFromServer(ref) : await getDoc(ref);
    if (!snap.exists()) return undefined;
    return this.toData<PulsoRequest>(snap);
  }

  // ── Sessions (v2) ───────────────────────────────────────────────────────

  /**
   * Returns all non-archived sessions ordered by createdAt ascending
   * (so the UI sees them in creation order).
   */
  async getSessions(): Promise<Session[]> {
    const profile=getClientProfile(),col=collection(db!, firestorePaths.sessions());
    const snap = await getDocs(isolatedProfile(profile)?query(col,...memberReadConstraints(profile)):col);
    const all = snap.docs.map(d => this.toData<Session>(d));
    return all
      .filter(s => !s.archived && recordInClientProfile(s))
      .sort((a: any, b: any) => {
        const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
        const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
        return dateA - dateB;
      });
  }

  /** Creates or upserts a session document. */
  async saveSession(session: Partial<Session>): Promise<Session> {
    if(isolatedProfile(getClientProfile())){
      const result=await clientAccessRequest<{session:Session}>('/api/pulso/client-sessions',{action:'create',profileId:getClientProfile().id,requestId:crypto.randomUUID(),label:session.label,originAmbiente:session.originAmbiente||'business',ambienteIds:session.ambienteIds||['business'],areaId:session.areaId??null});
      return result.session;
    }
    const id = session.id || `sess_${Date.now()}`;
    const now = serverTimestamp();
    const data = sanitizeForFirestore({
      ...session,
      ...ownerSharedEnvironmentMetadata(getClientProfile(),session),
      profileId: getClientProfile().id,
      id,
      updatedAt: now,
      createdAt: session.createdAt ? session.createdAt : now,
    });
    await setDoc(doc(db!, firestorePaths.session(id)), data, { merge: true });
    return { ...session, id, createdAt: new Date(), updatedAt: new Date() } as Session;
  }

  /** Partially updates a session document. */
  async updateSession(id: string, data: Partial<Session>): Promise<Session> {
    if(isolatedProfile(getClientProfile())){
      // Activity/read status is local to the viewer; it does not mutate shared authority.
      if(!['label','archived','ambienteIds'].some(key=>key in data))return (await this.getSessions()).find(session=>session.id===id) as Session;
      const existing=(await this.getSessions()).find(session=>session.id===id) as (Session&{revision?:number})|undefined;
      if(!existing)throw Error('sessão compartilhada indisponível');
      const result=await clientAccessRequest<{session:Session}>('/api/pulso/client-sessions',{action:'update',profileId:getClientProfile().id,contextId:id,revision:existing.revision,...(data.label!==undefined?{label:data.label}:{}),...(data.archived===true?{archived:true}:{}),...(data.ambienteIds?{ambienteIds:data.ambienteIds}:{})});return result.session;
    }
    const ref = doc(db!, firestorePaths.session(id));
    const clean = sanitizeForFirestore(data);
    await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return this.toData<Session>(snap);
  }

  /** Soft-deletes a session (sets archived = true). */
  async archiveSession(id: string): Promise<Session> {
    return this.updateSession(id, { archived: true, archivedAt: new Date() });
  }
}
