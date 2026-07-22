import api from './api';

interface RegisterParams {
  username: string;
  email: string;
  password: string;
  invite_code?: string;
}

interface LoginParams {
  username: string;
  password: string;
}

export const authAPI = {
  register: (params: RegisterParams) => api.post('/auth/register', params),
  login: (params: LoginParams) => api.post('/auth/login', params),
  getMe: () => api.get('/auth/me'),
};
