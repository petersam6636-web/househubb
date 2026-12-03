type AuthorizationPasswordCheckResult<T> = {
  data: T;
  error: unknown | null;
};

const retryDelays = [400, 1000];

export async function loadAuthorizationPasswordWithRetry<T>(
  load: () => Promise<AuthorizationPasswordCheckResult<T>>,
  shouldStop: () => boolean
) {
  let lastError: unknown = new Error(
    "Unable to check your authorization settings."
  );

  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    if (shouldStop()) return { cancelled: true as const };

    try {
      const { data, error } = await load();
      if (!error) return { cancelled: false as const, data };
      lastError = error;
    } catch (error) {
      lastError = error;
    }

    if (shouldStop()) return { cancelled: true as const };

    const retryDelay = retryDelays[attempt];
    if (retryDelay !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, retryDelay));
    }
  }

  throw lastError;
}
