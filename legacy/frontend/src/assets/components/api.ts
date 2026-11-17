// Uses environment variable if present, falls back to local machine development link
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export const API_ROUTES = {
  projects: `${BASE_URL}/api/projects`,
  experience: `${BASE_URL}/api/experience`,
};