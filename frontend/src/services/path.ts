import api from './api';

export const pathAPI = {
  generate: () => api.post('/path/generate'),
  get: () => api.get('/path'),
  updateProgress: (progress: number, steps?: any[]) =>
    api.put('/path/progress', { progress, steps: steps || null }),
};
