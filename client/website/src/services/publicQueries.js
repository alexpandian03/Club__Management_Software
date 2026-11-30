import { useQuery, useMutation } from '@tanstack/react-query';
import apiClient from './api.js';

const STALE_TIME = 30 * 1000; // 30 seconds

/**
 * 1. Public Club Profile & Contact Details
 */
export const usePublicSettings = () => {
  return useQuery({
    queryKey: ['public', 'settings'],
    queryFn: async () => {
      const res = await apiClient.get('/public/settings');
      return res.data;
    },
    staleTime: STALE_TIME
  });
};

/**
 * 2. Public Member Directory (Active & Approved)
 */
export const usePublicMembers = ({ page = 1, limit = 20, search = '' } = {}) => {
  return useQuery({
    queryKey: ['public', 'members', { page, limit, search }],
    queryFn: async () => {
      const params = { page, limit };
      if (search && search.trim()) params.search = search.trim();
      const res = await apiClient.get('/public/members', { params });
      return res;
    },
    staleTime: STALE_TIME
  });
};

/**
 * 3. Public Projects Showcase
 */
export const usePublicProjects = ({ page = 1, limit = 20, status = '' } = {}) => {
  return useQuery({
    queryKey: ['public', 'projects', { page, limit, status }],
    queryFn: async () => {
      const params = { page, limit };
      if (status && status !== 'All') params.status = status;
      const res = await apiClient.get('/public/projects', { params });
      return res;
    },
    staleTime: STALE_TIME
  });
};

/**
 * 4. Public Project Detail by ID
 */
export const usePublicProject = (id) => {
  return useQuery({
    queryKey: ['public', 'project', id],
    queryFn: async () => {
      if (!id) throw { code: 'NOT_FOUND', message: 'Project ID is required' };
      const res = await apiClient.get(`/public/projects/${id}`);
      return res.data;
    },
    enabled: Boolean(id),
    staleTime: STALE_TIME
  });
};

/**
 * 5. Public Meetings Calendar
 */
export const usePublicMeetings = ({ page = 1, limit = 20 } = {}) => {
  return useQuery({
    queryKey: ['public', 'meetings', { page, limit }],
    queryFn: async () => {
      const res = await apiClient.get('/public/meetings', { params: { page, limit } });
      return res;
    },
    staleTime: STALE_TIME
  });
};

/**
 * 6. Public News Articles
 */
export const usePublicNews = ({ page = 1, limit = 20, category = '', search = '' } = {}) => {
  return useQuery({
    queryKey: ['public', 'news', { page, limit, category, search }],
    queryFn: async () => {
      const params = { page, limit };
      if (category && category !== 'All') params.category = category;
      if (search && search.trim()) params.search = search.trim();
      const res = await apiClient.get('/public/news', { params });
      return res;
    },
    staleTime: STALE_TIME
  });
};

/**
 * 7. Public News Article by Slug
 */
export const usePublicArticle = (slug) => {
  return useQuery({
    queryKey: ['public', 'article', slug],
    queryFn: async () => {
      if (!slug) throw { code: 'NOT_FOUND', message: 'Article slug is required' };
      const res = await apiClient.get(`/public/news/${slug}`);
      return res.data;
    },
    enabled: Boolean(slug),
    staleTime: STALE_TIME
  });
};

/**
 * 8. Public Custom Dynamic Pages List & Detail by Slug
 */
export const usePublicPages = () => {
  return useQuery({
    queryKey: ['public', 'pages'],
    queryFn: async () => {
      const res = await apiClient.get('/public/pages');
      return Array.isArray(res?.data) ? res.data : [];
    },
    staleTime: STALE_TIME
  });
};

export const usePublicPage = (slug) => {
  return useQuery({
    queryKey: ['public', 'page', slug],
    queryFn: async () => {
      if (!slug) throw { code: 'NOT_FOUND', message: 'Page slug is required' };
      const res = await apiClient.get(`/public/pages/${slug}`);
      return res.data;
    },
    enabled: Boolean(slug),
    staleTime: STALE_TIME
  });
};

/**
 * 9. Submit Visitor Enquiry
 */
export const useSubmitEnquiry = () => {
  return useMutation({
    mutationFn: async (payload) => {
      const res = await apiClient.post('/public/enquiry', payload);
      return res;
    }
  });
};
