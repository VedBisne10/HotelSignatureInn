import axios, { AxiosError } from 'axios';

export const STORAGE_KEYS = {
  STAFF_TOKEN: 'hsi_staff_token',
  STAFF_USER: 'hsi_staff_user',
  GUEST_TOKEN: 'hsi_guest_token',
  GUEST_SESSION: 'hsi_guest_session',
} as const;

export const AUTH_EVENTS = {
  STAFF_EXPIRED: 'hsi:staff-session-expired',
  GUEST_EXPIRED: 'hsi:guest-session-expired',
} as const;

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const staffApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

staffApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.STAFF_TOKEN);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

staffApi.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new CustomEvent(AUTH_EVENTS.STAFF_EXPIRED));
    }
    return Promise.reject(error);
  }
);

export const guestApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

guestApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.GUEST_TOKEN);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

guestApi.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401 || error.response?.status === 410) {
      window.dispatchEvent(new CustomEvent(AUTH_EVENTS.GUEST_EXPIRED));
    }
    return Promise.reject(error);
  }
);

export const publicApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

export const extractErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (axios.isAxiosError(error)) {
    const apiMsg = (error.response?.data as { message?: string } | undefined)?.message;
    if (apiMsg) return apiMsg;
  }
  if (error instanceof Error) return error.message;
  return fallback;
};
