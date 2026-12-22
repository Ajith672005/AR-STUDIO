import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPublishedExperience } from '../services/experienceService';
import { experienceIdSchema } from '../lib/validation';

export function useExperience(id) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const run = ++requestId.current;
    setLoading(true);
    setError(null);

    const parsed = experienceIdSchema.safeParse(id);
    if (!parsed.success) {
      setError('That experience link is not valid. Check the address and try again.');
      setLoading(false);
      return null;
    }

    try {
      const result = await fetchPublishedExperience(parsed.data);
      if (run !== requestId.current) return null;
      setData(result);
      return result;
    } catch (err) {
      if (run !== requestId.current) return null;
      const message = String(err?.message || '');
      if (/not found|not available|404/i.test(message)) {
        setError('This experience is not published or does not exist.');
      } else if (/network|fetch/i.test(message)) {
        setError('We could not reach the server. Check your connection and try again.');
      } else {
        setError(message || 'We could not load this experience.');
      }
      return null;
    } finally {
      if (run === requestId.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  return { data, loading, error, retry: load };
}
