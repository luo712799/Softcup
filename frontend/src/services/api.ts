/**
 * API client — 使用原生 fetch，兼容原 axios 调用方式
 * 避免 axios + 外部注入脚本导致的 XHR 401 闪退
 */

const BASE = '/api';
const TO = 60000;

async function request(method: string, url: string, data?: any, config?: any) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), TO);

  // Build URL with query params
  let fullUrl = BASE + url;
  if (config?.params) {
    const s = new URLSearchParams();
    Object.entries(config.params).forEach(([k, v]: [string, any]) => {
      if (v != null && v !== '') s.append(k, String(v));
    });
    const q = s.toString();
    if (q) fullUrl += '?' + q;
  }

  // Build headers
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {};
  if (data != null && method !== 'GET') headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const init: RequestInit = { method, headers, signal: controller.signal };
  if (data != null && method !== 'GET' && method !== 'HEAD') init.body = JSON.stringify(data);

  let resp: Response;
  try {
    resp = await fetch(fullUrl, init);
    clearTimeout(tid);
  } catch {
    clearTimeout(tid);
    const err: any = new Error('网络连接失败');
    err.response = { status: 0, data: { message: '无法连接到服务器' } };
    throw err;
  }

  const body = await resp.json().catch(() => null);

  if (resp.status === 401) {
    // 登录页的 401 不跳转，让登录表单正常显示错误信息
    const isAuthEndpoint = url.startsWith('/auth/login') || url.startsWith('/auth/register');
    if (!isAuthEndpoint) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      localStorage.removeItem('role');
      window.location.replace('/login');
    }
    const err: any = new Error('未登录');
    err.response = { status: 401, data: body || { message: '未登录' } };
    throw err;
  }

  return { data: body, status: resp.status };
}

const api = {
  get: (url: string, config?: any) => request('GET', url, undefined, config),
  post: (url: string, data?: any, config?: any) => request('POST', url, data, config),
  put: (url: string, data?: any, config?: any) => request('PUT', url, data, config),
  delete: (url: string, config?: any) => request('DELETE', url, undefined, config),
};

export default api;
