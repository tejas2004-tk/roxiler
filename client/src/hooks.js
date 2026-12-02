import { useEffect, useState } from 'react';
import { request } from './api.js';

export function useQuery(path, delay = 0) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    setResult((previous) => ({ ...previous, loading: true, error: null }));

    const timeout = setTimeout(async () => {
      try {
        const data = await request(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ data, error: null, loading: false });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ data: null, error, loading: false });
      }
    }, delay);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [path, version, delay]);

  return { ...result, reload: () => setVersion((previous) => previous + 1) };
}

export function useListing(path, initialSort = 'name') {
  const [filters, setFilters] = useState({});
  const [order, setOrder] = useState({ sort: initialSort, direction: 'asc' });
  const params = new URLSearchParams(order);
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim());
  }

  return {
    ...useQuery(path + '?' + params, 140),
    filters,
    order,
    setFilter: (key, value) => setFilters((previous) => ({ ...previous, [key]: value })),
    clear: () => setFilters({}),
    sortBy: (key) => setOrder((previous) => ({
      sort: key,
      direction: previous.sort === key && previous.direction === 'asc' ? 'desc' : 'asc',
    })),
  };
}
