import Constants from 'expo-constants';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://sms-app-keerthi21460.onrender.com/api';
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