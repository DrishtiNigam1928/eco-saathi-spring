/**
 * Eco-Saathi API Service Client
 * Connects frontend UI to backend REST API at http://localhost:8281
 */

// Use relative URL so Vite proxy forwards requests to http://localhost:8281
const API_BASE_URL = "";

const TOKEN_KEY = "ecoToken";

function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

// fetch() that adds the login token (issued by the Spring Boot backend) to every request.
function authFetch(url, options = {}) {
  const token = getToken();
  if (!token) return fetch(url, options);
  return fetch(url, {
    ...options,
    headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` }
  });
}

export async function fetchHealth() {
  const res = await authFetch(`${API_BASE_URL}/api/health`);
  return res.json();
}

function buildQuery(params = {}) {
  const entries = Object.entries(params).filter(
    ([, val]) => val !== undefined && val !== null && val !== ''
  );
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export async function getIssues(params = {}) {
  const res = await authFetch(`${API_BASE_URL}/api/issues${buildQuery(params)}`);
  return res.json();
}

export async function getIssueById(id) {
  const res = await authFetch(`${API_BASE_URL}/api/issues/${id}`);
  return res.json();
}

export async function reportIssue(formData) {
  const res = await authFetch(`${API_BASE_URL}/report`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function uploadVoiceNote(file) {
  const formData = new FormData();
  formData.append('voiceNote', file);
  const res = await authFetch(`${API_BASE_URL}/uploadVoice`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function getAIStatus() {
  const res = await authFetch(`${API_BASE_URL}/api/ai/status`);
  return res.json();
}

export async function analyzeWithAI(data) {
  const { imageFile, imageFiles, audioFile, ...fields } = data || {};
  const activeImages = Array.isArray(imageFiles) && imageFiles.length > 0
    ? imageFiles
    : (imageFile ? [imageFile] : []);

  if (activeImages.length > 0 || audioFile) {
    const formData = new FormData();
    activeImages.forEach((file) => {
      if (file) formData.append('image', file);
    });
    if (audioFile) formData.append('voiceNote', audioFile);
    Object.entries(fields).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        formData.append(key, String(val));
      }
    });
    const res = await authFetch(`${API_BASE_URL}/api/ai/analyze`, {
      method: 'POST',
      body: formData
    });
    return res.json();
  }

  const res = await authFetch(`${API_BASE_URL}/api/ai/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields)
  });
  return res.json();
}

export async function verifyResolutionEvidenceApi({
  issueId,
  resolutionImage,
  resolution_lat,
  resolution_lng,
  resolution_remarks = ''
}) {
  const formData = new FormData();
  formData.append('issueId', String(issueId));
  formData.append('resolutionImage', resolutionImage);
  if (resolution_lat !== undefined && resolution_lat !== null) {
    formData.append('resolution_lat', String(resolution_lat));
  }
  if (resolution_lng !== undefined && resolution_lng !== null) {
    formData.append('resolution_lng', String(resolution_lng));
  }
  if (resolution_remarks) {
    formData.append('resolution_remarks', resolution_remarks);
  }
  const res = await authFetch(`${API_BASE_URL}/api/ai/verify-resolution`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function updateIssueStatus(id, updateData) {
  if (updateData instanceof FormData) {
    const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/status`, {
      method: 'PATCH',
      body: updateData
    });
    return res.json();
  }

  if (updateData && updateData.resolutionImage instanceof File) {
    const formData = new FormData();
    Object.entries(updateData).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        formData.append(key, val);
      }
    });
    const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/status`, {
      method: 'PATCH',
      body: formData
    });
    return res.json();
  }

  const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updateData)
  });
  return res.json();
}

export async function getOverviewAnalytics() {
  const res = await authFetch(`${API_BASE_URL}/api/analytics/overview`, { cache: 'no-store' });
  return res.json();
}

export async function getDepartments() {
  const res = await authFetch(`${API_BASE_URL}/api/departments`);
  return res.json();
}

export async function createDepartment(data) {
  const res = await authFetch(`${API_BASE_URL}/api/departments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function getAdmins() {
  const res = await authFetch(`${API_BASE_URL}/api/admin/admins`);
  return res.json();
}

export async function createAdmin(data) {
  const res = await authFetch(`${API_BASE_URL}/api/admin/create-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function lookupCitizen(phone) {
  const res = await authFetch(`${API_BASE_URL}/api/citizens/lookup${buildQuery({ phone })}`);
  return res.json();
}

export async function loginUser(credentials) {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  });
  const data = await res.json();
  if (data && data.token) {
    try {
      localStorage.setItem(TOKEN_KEY, data.token);
    } catch {
      // storage unavailable: the user will simply have to sign in again
    }
  }
  return data;
}

export async function getNotifications(params = {}) {
  const res = await authFetch(`${API_BASE_URL}/api/notifications${buildQuery(params)}`);
  return res.json();
}

export async function markNotificationRead(id) {
  const res = await authFetch(`${API_BASE_URL}/api/notifications/${id}/read`, {
    method: 'PATCH'
  });
  return res.json();
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
}

export function getIssueImageUrls(issue) {
  if (!issue) return [];
  if (Array.isArray(issue.image_urls) && issue.image_urls.length > 0) {
    return issue.image_urls.filter(Boolean).map(resolveMediaUrl);
  }
  if (typeof issue.image_urls === 'string' && issue.image_urls.trim()) {
    try {
      const parsed = JSON.parse(issue.image_urls);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(Boolean).map(resolveMediaUrl);
      }
    } catch {
      // Fall back to single image_url
    }
  }
  return issue.image_url ? [resolveMediaUrl(issue.image_url)] : [];
}

export const DEPARTMENT_SLUG_BY_CATEGORY = {
  garbage: 'health-sanitation',
  pothole: 'public-works',
  streetlight: 'electricity-lighting',
  water_leak: 'jal-sansthan',
  sewage: 'sewage-drainage',
  traffic_signal: 'traffic-transport',
  tree: 'horticulture-forestry'
};

export function toSlug(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getDepartmentSlug(dept) {
  if (!dept) return '';
  const catKey = String(dept.category_key || dept.department_category || '').trim().toLowerCase();
  if (catKey && DEPARTMENT_SLUG_BY_CATEGORY[catKey]) {
    return DEPARTMENT_SLUG_BY_CATEGORY[catKey];
  }
  return toSlug(dept.name || dept.department_name) || String(dept.id || dept.department_id || '');
}

export function getDepartmentPath(dept) {
  const slug = getDepartmentSlug(dept);
  return slug ? `/department/${slug}` : '/dept/dashboard';
}

export function findDepartmentBySlug(departments = [], slug = '') {
  const normalized = toSlug(slug);
  const raw = String(slug || '').trim().toLowerCase();
  return (
    departments.find((d) => {
      const canonical = getDepartmentSlug(d);
      const nameSlug = toSlug(d.name);
      const catSlug = toSlug(d.category_key);
      return (
        canonical === normalized ||
        canonical === raw ||
        nameSlug === normalized ||
        String(d.category_key || '').toLowerCase() === raw ||
        catSlug === normalized ||
        String(d.id) === raw
      );
    }) || null
  );
}

const ALLOWED_STAGE_TRANSITIONS = {
  pending: ['accepted', 'rejected'],
  accepted: ['in-progress', 'rejected'],
  'in-progress': ['resolved', 'rejected'],
  resolved: [],
  rejected: []
};

export function isStageAllowed(currentStatus, targetStatus) {
  const cur = String(currentStatus || 'pending').toLowerCase();
  const target = String(targetStatus || '').toLowerCase();
  return (ALLOWED_STAGE_TRANSITIONS[cur] || []).includes(target);
}

export function getStageSequenceWarning(currentStatus, targetStatus) {
  const cur = String(currentStatus || 'pending').toLowerCase();
  const target = String(targetStatus || '').toLowerCase();

  if (cur === 'resolved') {
    return 'This complaint is already resolved and closed.';
  }
  if (cur === 'rejected') {
    return 'This complaint has already been rejected.';
  }
  if (cur === target) {
    return `Stage already completed: "${target}" has already been recorded.`;
  }
  if (cur === 'pending' && target === 'in-progress') {
    return "Please follow the sequence: complete 'Accept Task' before clicking 'Mark In-Progress'.";
  }
  if (cur === 'pending' && target === 'resolved') {
    return "Please follow the sequence: complete 'Accept Task' and 'Mark In-Progress' before clicking 'Resolve & Close'.";
  }
  if (cur === 'accepted' && target === 'resolved') {
    return "Please follow the sequence: complete 'Mark In-Progress' before clicking 'Resolve & Close'.";
  }
  if (cur === 'in-progress' && target === 'accepted') {
    return "Stage already completed: 'Accept Task' is done. Proceed to 'Resolve & Close'.";
  }
  return 'Follow the workflow sequence: Accept Task -> Mark In-Progress -> Resolve & Close.';
}

export function canCitizenManageIssue(issue) {
  if (!issue || typeof window === 'undefined') return false;
  const isSuperAdmin = localStorage.getItem('superAdminAuth') === 'true';
  const isDeptAdmin = localStorage.getItem('deptAuth') === 'true';
  if (isSuperAdmin || isDeptAdmin) return false;
  const citizenPhone = String(localStorage.getItem('citizenPhone') || '').trim();
  const issuePhone = String(issue.reporter_phone || '').trim();
  return Boolean(citizenPhone && issuePhone && citizenPhone === issuePhone);
}

export async function editCitizenIssue(id, payload) {
  const { newImageFiles = [], keptImageUrls, imagesEdited, ...fields } = payload || {};
  const hasFiles = Array.isArray(newImageFiles) && newImageFiles.length > 0;

  if (hasFiles || imagesEdited) {
    const formData = new FormData();
    formData.append('role', 'citizen');
    formData.append('imagesEdited', 'true');
    if (keptImageUrls !== undefined) {
      formData.append('keptImageUrls', JSON.stringify(keptImageUrls));
    }
    Object.entries(fields).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        formData.append(key, String(val));
      }
    });
    newImageFiles.forEach((file) => {
      if (file) formData.append('image', file);
    });
    const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/citizen-edit`, {
      method: 'PATCH',
      body: formData
    });
    return res.json();
  }

  const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/citizen-edit`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...fields, role: 'citizen' })
  });
  return res.json();
}

export async function deleteCitizenIssue(id, reporterPhone) {
  const res = await authFetch(`${API_BASE_URL}/api/issues/${id}/citizen-delete`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reporter_phone: reporterPhone, role: 'citizen' })
  });
  return res.json();
}

export { API_BASE_URL };
