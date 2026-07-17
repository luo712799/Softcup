import api from './api';

export const evaluationAPI = {
  getReport: () => api.get('/evaluation/report'),
  getFullReport: () => api.get('/evaluation/full-report'),
  getAchievement: () => api.get('/evaluation/achievement'),
  getMastery: () => api.get('/evaluation/mastery'),
  getHeatmap: (days = 90) => api.get(`/evaluation/heatmap?days=${days}`),
  getRadar: () => api.get('/evaluation/radar'),
  adjustPlan: () => api.get('/evaluation/adjust-plan'),
  track: (params: {
    behavior_type: string;
    resource_id?: number;
    dimension?: string;
    duration_seconds?: number;
    quiz_score?: number;
    feedback?: string;
  }) => api.post('/evaluation/track', null, { params }),
};
