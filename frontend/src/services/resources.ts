import api from './api';

interface GenerateParams {
  knowledge_points: string[];
  resource_types: string[];
  difficulty?: string;
}

export const resourceAPI = {
  generate: (params: GenerateParams) => api.post('/resources/generate', params),
  plan: (user_intent: string) => {
    const token = localStorage.getItem('token');
    return fetch('/api/resources/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ user_intent }),
    });
  },
  generateByPlan: (subject: string, types: string[]) => {
    const token = localStorage.getItem('token');
    return fetch('/api/resources/generate_by_plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subject, types }),
    });
  },
  naturalGenerate: (prompt: string) => {
    const token = localStorage.getItem('token');
    return fetch('/api/resources/natural_generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ prompt }),
    });
  },
  list: (params?: { resource_type?: string; difficulty?: string; page?: number }) =>
    api.get('/resources', { params }),
  getById: (id: number) => api.get(`/resources/${id}`),
  delete: (id: number) => api.delete(`/resources/${id}`),
};
