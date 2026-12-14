import { useCallback, useEffect, useState } from 'react';
import { publicApi } from '../services/api';
import { ALL_DEPARTMENTS, ApiSuccessResponse, DepartmentRecord } from '../types';

export interface DepartmentOption {
  code: string;
  label: string;
  description?: string;
}

let cachedDepartments: DepartmentOption[] = ALL_DEPARTMENTS;
const subscribers = new Set<(next: DepartmentOption[]) => void>();

const notifySubscribers = (next: DepartmentOption[]) => {
  cachedDepartments = next;
  subscribers.forEach((fn) => fn(next));
};

export const formatDepartmentLabel = (code: string): string => {
  const found = cachedDepartments.find((d) => d.code.toLowerCase() === code.toLowerCase());
  if (found) return found.label;

  return code
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

export const fetchAndCacheDepartments = async (): Promise<DepartmentOption[]> => {
  try {
    const res = await publicApi.get<ApiSuccessResponse<DepartmentRecord[]>>('/departments');
    if (Array.isArray(res.data.data) && res.data.data.length > 0) {
      const mapped: DepartmentOption[] = res.data.data.map((d) => ({
        code: d.code,
        label: d.name,
        description: d.description,
      }));
      notifySubscribers(mapped);
      return mapped;
    }
  } catch {
    // Keep cached fallback list if backend is restarting
  }
  return cachedDepartments;
};

export const useDepartments = () => {
  const [departments, setDepartments] = useState<DepartmentOption[]>(cachedDepartments);

  useEffect(() => {
    const listener = (next: DepartmentOption[]) => setDepartments(next);
    subscribers.add(listener);
    void fetchAndCacheDepartments();
    return () => {
      subscribers.delete(listener);
    };
  }, []);

  const reloadDepartments = useCallback(async () => {
    return fetchAndCacheDepartments();
  }, []);

  return { departments, reloadDepartments };
};
