import api from './api';

export const profileAPI = {
  chat: (message: string) =>
    fetch('/api/profile/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
      body: JSON.stringify({ message }),
    }),
  getProfile: () => api.get('/profile'),
  getVersion: () => api.get('/profile/version'),
};
