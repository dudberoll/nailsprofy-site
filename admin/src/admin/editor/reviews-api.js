import { useFetchClient } from '@strapi/strapi/admin';

const endpoint = '/content-manager/collection-types/api::review.review';
export function useReviewsApi() {
  const { get, post, put } = useFetchClient();
  async function listReviews() {
    const items = [];
    let page = 1, pageCount = 1;
    do {
      const response = await get(`${endpoint}?page=${page}&pageSize=100&sort=id:asc`);
      items.push(...response.data.results);
      pageCount = response.data.pagination.pageCount;
      page++;
    } while (page <= pageCount);
    return items;
  }
  async function saveReview(id, fields) {
    const response = id ? await put(`${endpoint}/${encodeURIComponent(id)}`, fields) : await post(endpoint, fields);
    return response.data.data;
  }
  return { listReviews, saveReview };
}
