import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15_000,
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

const AUTH_ENDPOINTS = ['/auth/me', '/auth/login', '/auth/register'];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error); // keep aborts recognisable

    const status = error.response?.status ?? 0;
    const url = error.config?.url ?? '';

    if (status === 401 && unauthorizedHandler && !AUTH_ENDPOINTS.some((p) => url.startsWith(p))) {
      unauthorizedHandler();
    }

    const payload = error.response?.data?.error;
    const normalised = new Error(payload?.message || error.message || 'Something went wrong');
    normalised.status = status;
    normalised.details = payload?.details;
    return Promise.reject(normalised);
  }
);

export const unwrap = (response) => response.data.data;

/** { items, meta } for paginated endpoints */
export const unwrapList = (response) => ({ items: response.data.data, meta: response.data.meta });

export const isCanceled = (error) => axios.isCancel(error);
