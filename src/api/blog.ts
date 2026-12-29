import { api } from './client';
import type { BlogPost, BlogPostDetail, SaveBlogPostRequest } from '../types';

export const blogApi = {
  async list() {
    const { data } = await api.get<BlogPost[]>('/blog');
    return data;
  },

  async get(id: string) {
    const { data } = await api.get<BlogPostDetail>(`/blog/${id}`);
    return data;
  },

  /** Aşağıdakılar yalnız Admin üçündür. */
  async create(request: SaveBlogPostRequest) {
    const { data } = await api.post<BlogPostDetail>('/blog', request);
    return data;
  },

  async update(id: string, request: SaveBlogPostRequest) {
    const { data } = await api.put<BlogPostDetail>(`/blog/${id}`, request);
    return data;
  },

  async remove(id: string) {
    await api.delete(`/blog/${id}`);
  },
};
