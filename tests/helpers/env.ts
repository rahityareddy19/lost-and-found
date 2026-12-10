type EnvOverrides = Record<string, string | undefined>;

/**
 * Runs `fn` with temporary `process.env` overrides and always restores the
 * previous values afterwards, so environment-sensitive tests stay isolated.
 * A value of `undefined` removes the variable for the duration of the call.
 */
export function withEnv<T>(overrides: EnvOverrides, fn: () => T): T {
  const restore = applyEnv(overrides);
  try {
    return fn();
  } finally {
    restore();
  }
}

/** Async variant of {@link withEnv}: restores the environment only after `fn` settles. */
export async function withEnvAsync<T>(overrides: EnvOverrides, fn: () => Promise<T>): Promise<T> {
  const restore = applyEnv(overrides);
  try {
    return await fn();
  } finally {
    restore();
  }
}

function applyEnv(overrides: EnvOverrides): () => void {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    setEnv(key, value);
  }
  return () => {
    for (const [key, value] of previous) setEnv(key, value);
  };
}

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}
