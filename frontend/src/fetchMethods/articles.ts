import { apiUrl } from "../lib/apiUrl";
import getToken from "../lib/getToken";

// =========================================================
// Types
// =========================================================

export type ArticleStatus = "draft" | "published";
export type ArticleID = number;
export type ThreadID = number;
export type ForumID = number;
export type ISODateString = string;

interface ArticleBase {
  id: ArticleID;
  author_id: string | null;
  author_name: string;
  author_image: string;
  thread_id: ThreadID | null;
  forum_id: ForumID | null;
  title: string;
  slug: string;
  summary: string;
  image_url: string | null;
  views: number;
  created_at: ISODateString;
  updated_at: ISODateString;
}

// Keep the status and publication timestamp consistent in TypeScript.
type PublicationState<S extends ArticleStatus> = S extends "published"
  ? { status: "published"; published_at: ISODateString }
  : { status: "draft"; published_at: null };

// List endpoints do not include the HTML content.
export type ArticleSummary<S extends ArticleStatus = ArticleStatus> =
  ArticleBase & PublicationState<S>;

// Detail and mutation endpoints include the full HTML content.
export type Article<S extends ArticleStatus = ArticleStatus> =
  ArticleSummary<S> & { content: string };

export type PublishedArticle = Article<"published">;
export type DraftArticle = Article<"draft">;

export interface ArticleListResponse<S extends ArticleStatus = ArticleStatus> {
  articles: ArticleSummary<S>[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface CreateArticleInput {
  title: string;
  slug: string;
  summary?: string;
  content?: string;
  image_url?: string | null;
  thread_id?: ThreadID | null;
}

// PATCH requires at least one editable field. Server-managed fields
// (id, author_id, status, views, timestamps) are not part of this type.
type RequireAtLeastOne<T> = {
  [K in keyof T]-?: Required<Pick<T, K>> & Partial<Omit<T, K>>;
}[keyof T];

export type UpdateArticleInput = RequireAtLeastOne<CreateArticleInput>;

export class CreateArticleError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "CreateArticleError";
    this.status = status;
  }
}

// =========================================================
// Public endpoints
// =========================================================

// GET /api/articles?page=1
export async function getArticles(
  page = 1,
  signal?: AbortSignal,
): Promise<ArticleListResponse<"published">> {
  const params = new URLSearchParams({ page: String(page) });

  const res = await fetch(`${apiUrl}/api/articles?${params.toString()}`, {
    method: "GET",
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to get articles");
  }

  const data: ArticleListResponse<"published"> = await res.json();
  return data;
}

// GET /api/articles/{slug}
export async function getArticle(
  slug: string,
  signal?: AbortSignal,
): Promise<PublishedArticle> {
  const res = await fetch(`${apiUrl}/api/articles/${encodeURIComponent(slug)}`, {
    method: "GET",
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to get article");
  }

  const data: PublishedArticle = await res.json();
  return data;
}

// =========================================================
// Article management
// =========================================================

// POST /api/articles
export async function createArticle(
  item: CreateArticleInput,
  signal?: AbortSignal,
): Promise<DraftArticle> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      title: item.title,
      slug: item.slug,
      summary: item.summary,
      content: item.content,
      image_url: item.image_url,
      thread_id: item.thread_id,
    }),
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new CreateArticleError(
      message || "Failed to create article",
      res.status,
    );
  }

  const data: DraftArticle = await res.json();
  return data;
}

// PATCH /api/articles/{id}
export async function updateArticle(
  id: ArticleID,
  item: UpdateArticleInput,
  signal?: AbortSignal,
): Promise<Article> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    // JSON.stringify omits undefined fields, but preserves explicit null.
    body: JSON.stringify({
      title: item.title,
      slug: item.slug,
      summary: item.summary,
      content: item.content,
      image_url: item.image_url,
      thread_id: item.thread_id,
    }),
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to update article");
  }

  const data: Article = await res.json();
  return data;
}

// DELETE /api/articles/{id}
export async function deleteArticle(
  id: ArticleID,
  signal?: AbortSignal,
): Promise<void> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to delete article");
  }

  // The Go endpoint returns 204 No Content. Do not call res.json().
}

// =========================================================
// Administration
// =========================================================

// GET /api/admin/articles?page=1&status=draft
// Omit status to retrieve both drafts and published articles.
export async function getAdminArticles<S extends ArticleStatus>(
  password: string,
  page: number | undefined,
  status: S,
  signal?: AbortSignal,
): Promise<ArticleListResponse<S>>;
export async function getAdminArticles(
  password: string,
  page?: number,
  status?: ArticleStatus,
  signal?: AbortSignal,
): Promise<ArticleListResponse>;
export async function getAdminArticles(
  password: string,
  page = 1,
  status?: ArticleStatus,
  signal?: AbortSignal,
): Promise<ArticleListResponse> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const params = new URLSearchParams({ page: String(page) });
  if (status !== undefined) {
    params.set("status", status);
  }

  const res = await fetch(`${apiUrl}/api/admin/articles?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-Admin-Password": password,
    },
    cache: "no-store",
    redirect: "error",
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to get admin articles");
  }

  const data: ArticleListResponse = await res.json();
  return data;
}

// GET /api/articles/{id}/edit
export async function getEditableArticle(
  id: ArticleID,
  signal?: AbortSignal,
): Promise<Article> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles/${id}/edit`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to open article");
  }

  const data: Article = await res.json();
  return data;
}

// =========================================================
// Publication
// =========================================================

// POST /api/articles/{id}/publish
export async function publishArticle(
  id: ArticleID,
  signal?: AbortSignal,
): Promise<PublishedArticle> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles/${id}/publish`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to publish article");
  }

  const data: PublishedArticle = await res.json();
  return data;
}

// POST /api/articles/{id}/unpublish
export async function unpublishArticle(
  id: ArticleID,
  signal?: AbortSignal,
): Promise<DraftArticle> {
  const token = await getToken();
  if (!token) throw new Error("Unauthorized");

  const res = await fetch(`${apiUrl}/api/articles/${id}/unpublish`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal: signal ?? null,
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || "Failed to unpublish article");
  }

  const data: DraftArticle = await res.json();
  return data;
}
