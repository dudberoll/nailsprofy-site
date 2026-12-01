import { useFetchClient } from '@strapi/strapi/admin';
import { useRef } from 'react';

const endpoint = '/content-manager/collection-types/api::master.master';
const maxPhotoSize = 10 * 1024 * 1024;

function card(item) {
  return {
    documentId: item.documentId,
    stableId: item.stableId,
    level: item.level,
    visible: item.visible,
    title: item.title,
    experience: item.experience || '',
    text: item.text,
    photo: item.photo || null,
  };
}

export function useMastersApi() {
  const { get, put, post } = useFetchClient();
  const uploads = useRef(new WeakMap());

  async function readMaster(id) {
    const response = await get(`${endpoint}/${encodeURIComponent(id)}`);
    return response.data.data;
  }

  async function listMasters() {
    const entries = [];
    let page = 1;
    let pageCount = 1;
    do {
      const response = await get(`${endpoint}?page=${page}&pageSize=100&sort=order:asc`);
      entries.push(...response.data.results);
      pageCount = response.data.pagination.pageCount;
      page += 1;
    } while (page <= pageCount);
    return Promise.all(entries.map(async (entry) => card(await readMaster(entry.documentId))));
  }

  async function saveMaster(documentId, fields, file) {
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > maxPhotoSize || !file.size)) {
      throw new Error('Выберите фото JPG, PNG или WebP размером до 10 МБ.');
    }
    const data = {};
    for (const key of ['title', 'experience', 'text']) {
      if (Object.prototype.hasOwnProperty.call(fields, key)) data[key] = fields[key];
    }
    if (file) {
      let uploaded = uploads.current.get(file);
      if (!uploaded) {
        const form = new FormData();
        form.append('files', file);
        const response = await post('/upload/files', form);
        uploaded = Array.isArray(response.data) ? response.data[0] : response.data;
        uploads.current.set(file, uploaded);
      }
      data.photo = uploaded.id;
    }
    await put(`${endpoint}/${encodeURIComponent(documentId)}`, data);
    return card(await readMaster(documentId));
  }

  return { listMasters, saveMaster, readMaster: async (id) => card(await readMaster(id)) };
}
