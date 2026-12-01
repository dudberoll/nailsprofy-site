import { useFetchClient } from '@strapi/strapi/admin';

const endpoint = '/content-manager/collection-types/api::article.article';
export function useBlogApi() {
  const { get, put, post } = useFetchClient();
  return {
    async list(search, page) {
      const params = new URLSearchParams({ page, pageSize: '20', sort: 'title:asc' });
      if (search) params.set('_q', search.toLowerCase());
      return (await get(`${endpoint}?${params}`)).data;
    },
    async read(id) { return (await get(`${endpoint}/${encodeURIComponent(id)}`)).data.data; },
    async save(id, form) {
      const data = { title: form.title, searchTitle: form.title.toLowerCase(), text: form.text, category: form.category, body: form.body };
      if (id) return (await put(`${endpoint}/${encodeURIComponent(id)}`, data)).data.data;
      const key = crypto.randomUUID();
      return (await post(endpoint, { ...data, stableId: `new-${key}`, slug: `article-${key}` })).data.data;
    },
  };
}
