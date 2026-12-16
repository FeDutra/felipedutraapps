/**
 * A bench can start in an empty environment. The server owns the stable
 * environment context identity; retries must resolve the same operation.
 */
export function benchEnvironmentOperationKey(profileId: string, ambiente: string) {
  if (!/^[a-zA-Z0-9_-]{2,160}$/.test(profileId) || !['business', 'studio', 'self', 'home', 'out'].includes(ambiente)) {
    throw Error('escolha um ambiente válido para abrir a bancada');
  }
  return `bench-environment-v1:${profileId}:${ambiente}`;
}

export function createBenchEnvironmentContextResolver<T>() {
  const pending = new Map<string, Promise<T>>();
  return {
    resolve(input: {
      profileId: string;
      ambiente: string;
      existing: () => T | undefined;
      ensure: (operationKey: string) => Promise<T>;
    }): Promise<T> {
      const key = benchEnvironmentOperationKey(input.profileId, input.ambiente);
      const existing = input.existing();
      if (existing) return Promise.resolve(existing);
      const inflight = pending.get(key);
      if (inflight) return inflight;
      // Schedule preparation after recording its identity so concurrent clicks
      // cannot start two operations before the first await.
      const task = Promise.resolve().then(() => input.existing() || input.ensure(key));
      pending.set(key, task);
      void task.then(
        () => { if (pending.get(key) === task) pending.delete(key); },
        () => { if (pending.get(key) === task) pending.delete(key); },
      );
      return task;
    },
  };
}
