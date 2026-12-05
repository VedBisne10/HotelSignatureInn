import axios from 'axios';

export const STORAGE_KEYS = {
  STAFF_TOKEN: 'hsi_staff_token',
  STAFF_USER: 'hsi_staff_user',
  GUEST_TOKEN: 'hsi_guest_token',
  GUEST_SESSION: 'hsi_guest_session',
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

export const publicApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});
