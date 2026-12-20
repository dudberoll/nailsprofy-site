import type { DataRowItem } from './ExpandableDataRow';

export const defaultItems: DataRowItem[] = [
  {
    id: 'usr_01',
    categoryInitial: 'М',
    user: {
      name: 'обновлён профиль мастера',
      email: 'Анна Иванова',
    },
    status: 'active',
    date: 'Oct 24, 2026',
  },
  {
    id: 'usr_02',
    categoryInitial: 'Б',
    user: {
      name: 'добавлена статья об уходе',
      email: 'Как ухаживать за ногтями после маникюра и сохранить покрытие надолго',
    },
    status: 'pending',
    date: 'Oct 22, 2026',
  },
  {
    id: 'usr_03',
    categoryInitial: 'О',
    user: {
      name: 'добавлен отзыв клиента',
      email: 'Мария Иванова',
    },
    status: 'active',
    date: 'Oct 19, 2026',
  },
  {
    id: 'usr_04',
    categoryInitial: 'П',
    user: {
      name: 'удалена работа',
      email: 'Маникюр с дизайном',
    },
    status: 'deleted',
    date: 'Oct 14, 2026',
  },
  {
    id: 'usr_05',
    categoryInitial: 'М',
    user: { name: 'изменена специализация', email: 'Мария Петрова' },
    status: 'active',
    date: 'Oct 12, 2026',
  },
  {
    id: 'usr_06',
    categoryInitial: 'Б',
    user: { name: 'обновлён текст статьи', email: 'Как ухаживать за волосами' },
    status: 'pending',
    date: 'Oct 10, 2026',
  },
  {
    id: 'usr_07',
    categoryInitial: 'О',
    user: { name: 'исправлен текст отзыва', email: 'Елена Петрова' },
    status: 'active',
    date: 'Oct 8, 2026',
  },
  {
    id: 'usr_08',
    categoryInitial: 'П',
    user: { name: 'удалена работа', email: 'Педикюр с покрытием' },
    status: 'deleted',
    date: 'Oct 6, 2026',
  },
  {
    id: 'usr_09',
    categoryInitial: 'М',
    user: { name: 'добавлен мастер', email: 'Елена Смирнова' },
    status: 'active',
    date: 'Oct 4, 2026',
  },
  {
    id: 'usr_10',
    categoryInitial: 'Б',
    user: { name: 'изменён заголовок статьи', email: 'Выбор формы ногтей' },
    status: 'pending',
    date: 'Oct 2, 2026',
  },
];

export function exampleDetails(item: DataRowItem) {
  const examples: Record<string, { fields: string[][]; actions: string[] }> = {
    М: {
      fields: [
        ['Имя', item.user.email],
        ['Специализация', 'мастер маникюра'],
        ['Опыт', '5 лет'],
      ],
      actions: [
        'добавил SEO-заголовок',
        'настроил метаданные',
        'обновил описание мастера',
        'выложил на сайт',
      ],
    },
    Б: {
      fields: [
        ['Название', item.user.email],
        ['Раздел', 'блог'],
      ],
      actions: ['обновил текст статьи', 'добавил SEO-заголовок', 'настроил метаданные', 'выложил на сайт'],
    },
    О: {
      fields: [
        ['Имя', item.user.email],
        ['Раздел', 'отзывы'],
      ],
      actions: ['добавил отзыв', 'подготовил текст', 'выложил на сайт'],
    },
    П: {
      fields: [
        ['Работа', item.user.email],
        ['Раздел', 'портфолио'],
      ],
      actions: ['добавил фотографию', 'обновил описание работы', 'выложил на сайт'],
    },
  };
  const example = examples[item.categoryInitial || ''] || examples.М;
  const fields = [...example.fields, ['Время', '24 октября 2026, 14:30']];
  const actions = example.actions;
  return { fields, actions };
}
