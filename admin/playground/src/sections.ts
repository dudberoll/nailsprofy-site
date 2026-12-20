import type { Category } from './drafts';

export const sections = {
  masters: {
    id: 'masters',
    label: 'Мастера',
    initial: 'М',
    detail: 'Перейти к мастерам',
    forms: ['мастер', 'мастера', 'мастеров'],
  },
  articles: {
    id: 'blog',
    label: 'Блог',
    initial: 'Б',
    detail: 'Перейти к статьям',
    forms: ['статья', 'статьи', 'статей'],
  },
  reviews: {
    id: 'reviews',
    label: 'Отзывы',
    initial: 'О',
    detail: 'Перейти к отзывам',
    forms: ['отзыв', 'отзыва', 'отзывов'],
  },
  portfolio: { id: 'portfolio', label: 'Портфолио', initial: 'П', forms: ['работа', 'работы', 'работ'] },
} as const satisfies Record<
  Category,
  { id: string; label: string; initial: string; detail?: string; forms: readonly string[] }
>;

export const navigation = [{ id: 'home', label: 'Главная' }, ...Object.values(sections)];
export const shortcuts = [sections.masters, sections.articles, sections.reviews];
export const filters = [sections.articles, sections.masters, sections.reviews, sections.portfolio];
export function categoryForInitial(initial: string) {
  return (Object.keys(sections) as Category[]).find((key) => sections[key].initial === initial);
}
