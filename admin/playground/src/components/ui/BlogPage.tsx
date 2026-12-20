import React, { useEffect, lazy, Suspense, useState } from 'react';
import {
  blogCategories,
  formatBlogDate,
  type BlogArticle,
} from '../../../../../website/src/data/blog-shared';
import type { ArticlePhotos } from './ArticlePreview';
import type { Media } from '../../drafts';
import { FoxIcon } from './FoxIcon';
import { CatalogHeader, CatalogCard, useCatalogSelection } from './Catalog';
import './BlogPage.css';

const ArticlePreview = lazy(() => import('./ArticlePreview'));
const PAGE_SIZE = 12;
function newArticle(): BlogArticle {
  const now = new Date();
  const id = crypto.randomUUID();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 00:00:00`;
  return {
    id,
    wp_id: -Date.now(),
    slug: `statya-${id}`,
    url: `/blog/statya-${id}/`,
    date,
    category: 'Советы',
    title: '',
    text: '',
    readingTime: '',
    body: [''],
    tips: [],
  };
}

export function BlogPage({
  openId,
  items,
  onRemove,
  onSave,
  photos,
}: {
  onRemove: (ids: string[]) => Promise<void>;
  openId?: string;
  items: BlogArticle[];
  onSave: (id: string, value: BlogArticle | null, media?: Media[]) => Promise<void>;
  photos: ArticlePhotos;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Все');
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<BlogArticle | null>(null);
  const [creating, setCreating] = useState(false);
  const selection = useCatalogSelection();
  const [error, setError] = useState('');
  const articles = [...items].sort((a, b) => b.date.localeCompare(a.date));
  useEffect(() => {
    if (openId) {
      const item = articles.find((article) => article.id === openId);
      if (item) {
        setCreating(false);
        setOpened(item);
      }
    }
  }, [openId]);
  const filtered = articles.filter(
    (article) =>
      (category === 'Все' || article.category === category) &&
      `${article.title} ${article.text}`
        .toLocaleLowerCase('ru')
        .includes(search.trim().toLocaleLowerCase('ru')),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  async function remove(ids: string[]) {
    if (!ids.length || !window.confirm(`Удалить статей: ${ids.length}?`)) return false;
    try {
      await onRemove(ids);
      setError('');
      selection.reset();
      setOpened(null);
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось сохранить удаление.');
      return false;
    }
  }
  return (
    <section className="masters-page blog-editor">
      <CatalogHeader
        category="articles"
        icon={<FoxIcon />}
        selection={selection}
        empty={!items.length}
        onRemove={remove}
        onAdd={() => {
          setCreating(true);
          setOpened(newArticle());
        }}
      >
        <p>Статей: {articles.length}</p>
      </CatalogHeader>
      {error && !opened && (
        <p className="masters-delete-error" role="alert">
          {error}
        </p>
      )}
      <div className="blog-editor__tools">
        <input
          type="search"
          aria-label="Поиск статей"
          placeholder="Поиск статей"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
            selection.reset();
          }}
        />
        <div className="blog-editor__filters" aria-label="Категории статей">
          {blogCategories.map((item) => (
            <button
              key={item.slug}
              type="button"
              aria-pressed={category === item.label}
              onClick={() => {
                setCategory(item.label);
                setPage(1);
                selection.reset();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <div className="masters-grid blog-editor__grid">
          {shown.map((article) => (
            <CatalogCard
              key={article.id}
              id={article.id}
              selection={selection}
              variant="article"
              onOpen={() => {
                setCreating(false);
                setOpened(article);
              }}
            >
              <div className="blog-editor__copy">
                <p className="blog-editor__category">{article.category}</p>
                <h2>{article.title}</h2>
                <p className="blog-editor__excerpt">{article.text}</p>
                <span className="blog-editor__date">{formatBlogDate(article.date)}</span>
              </div>
            </CatalogCard>
          ))}
        </div>
      ) : (
        <p className="blog-editor__empty">Статьи не найдены.</p>
      )}
      {totalPages > 1 && (
        <nav className="blog-editor__pagination" aria-label="Страницы блога">
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
            Назад
          </button>
          <span>
            Страница {currentPage} из {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setPage(currentPage + 1)}
          >
            Вперёд
          </button>
        </nav>
      )}
      {opened && (
        <Suspense fallback={<p role="status">Загружаем редактор…</p>}>
          <ArticlePreview
            key={opened.id}
            article={opened}
            photos={photos}
            creating={creating}
            onClose={() => {
              setOpened(null);
              setError('');
            }}
            onDelete={() => {
              void remove([opened.id]);
            }}
            onSave={async (updated, media) => {
              try {
                await onSave(updated.id, updated, media);
                setCreating(false);
                setError('');
                setOpened(updated);
                return true;
              } catch (error) {
                setError(error instanceof Error ? error.message : 'Не удалось сохранить статью.');
                return false;
              }
            }}
            error={error}
          />
        </Suspense>
      )}
    </section>
  );
}
