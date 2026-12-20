export const blogCategories = [
	{ slug: "all", label: "Все" },
	{ slug: "sovety", label: "Советы" },
	{ slug: "manikyur", label: "Маникюр" },
	{ slug: "pedikyur", label: "Педикюр" },
	{ slug: "volosy", label: "Волосы" },
	{ slug: "brovi", label: "Брови" },
] as const;

export type BlogCategorySlug = (typeof blogCategories)[number]["slug"];
export type BlogCategory = Exclude<(typeof blogCategories)[number]["label"], "Все">;

export type BlogArticle = {
	id: string;
	wp_id: number;
	slug: string;
	url: string;
	date: string;
	category: BlogCategory;
	title: string;
	text: string;
	readingTime: string;
	body: string[];
	tips: string[];
};

export function formatBlogDate(date: string) {
	return new Intl.DateTimeFormat("ru-RU", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	}).format(new Date(`${date.replace(" ", "T")}Z`));
}
