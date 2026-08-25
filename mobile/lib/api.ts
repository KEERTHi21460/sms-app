import Constants from 'expo-constants';

const apiHost = Constants.expoConfig?.hostUri?.split(':')[0] || '127.0.0.1';
export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${apiHost}:5000/api`;
let accessToken = '';

export function setAccessToken(token: string) {
  accessToken = token;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || data.error || 'Request failed');
  return data as T;
}