package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/auth"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/models"
)

const articlePageSize = 14
const articleMaxBody = 4 << 20 // 4 MiB, including JSON encoding overhead

// ArticleResponse is used by public and administrative endpoints.
// Content is omitted from list responses, even for published articles.
type ArticleResponse struct {
	ID          int64      `json:"id"`
	AuthorID    *string    `json:"author_id"`
	AuthorName  string     `json:"author_name"`
	AuthorImage string     `json:"author_image"`
	ThreadID    *int64     `json:"thread_id"`
	ForumID     *int64     `json:"forum_id"`
	Title       string     `json:"title"`
	Slug        string     `json:"slug"`
	Summary     string     `json:"summary"`
	Content     *string    `json:"content,omitempty"`
	ImageURL    *string    `json:"image_url"`
	Status      string     `json:"status"`
	Views       int64      `json:"views"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

type ArticleListResponse struct {
	Articles   []ArticleResponse `json:"articles"`
	Page       int64             `json:"page"`
	PageSize   int               `json:"page_size"`
	Total      int64             `json:"total"`
	TotalPages int64             `json:"total_pages"`
}

// Distinguish an omitted PATCH field from an explicit JSON null.
type articleOptional[T any] struct {
	Present bool
	Value   *T
}

func (o *articleOptional[T]) UnmarshalJSON(data []byte) error {
	o.Present = true
	return json.Unmarshal(data, &o.Value)
}

type articleInput struct {
	Title    articleOptional[string] `json:"title"`
	Slug     articleOptional[string] `json:"slug"`
	Summary  articleOptional[string] `json:"summary"`
	Content  articleOptional[string] `json:"content"`
	ImageURL articleOptional[string] `json:"image_url"`
	ThreadID articleOptional[int64]  `json:"thread_id"`
}

type articleField struct {
	column string
	value  any
}

// All column names passed here are hardcoded, never supplied by the client.
func (in *articleInput) fields(creating bool) ([]articleField, error) {
	fields := make([]articleField, 0, 6)

	if creating && (!in.Title.Present || !in.Slug.Present) {
		return nil, errors.New("title and slug are required")
	}

	for _, field := range []struct {
		name     string
		input    *articleOptional[string]
		min, max int
		trim     bool
	}{
		{"title", &in.Title, 1, 300, true},
		{"slug", &in.Slug, 1, 300, true},
		{"summary", &in.Summary, 0, 2000, true},
		{"content", &in.Content, 0, 500000, false},
	} {
		if !field.input.Present {
			continue
		}
		if field.input.Value == nil {
			return nil, fmt.Errorf("%s cannot be null", field.name)
		}
		value := *field.input.Value
		if field.trim {
			value = strings.TrimSpace(value)
		}
		if field.name == "slug" {
			value = strings.ToLower(value)
			if !validArticleSlug(value) {
				return nil, errors.New("invalid slug: use letters, numbers and hyphens; 'new' is reserved")
			}
		}
		length := utf8.RuneCountInString(value)
		if length < field.min || length > field.max {
			return nil, fmt.Errorf("%s must contain between %d and %d characters", field.name, field.min, field.max)
		}
		if strings.ContainsRune(value, 0) {
			return nil, fmt.Errorf("%s contains an invalid character", field.name)
		}
		fields = append(fields, articleField{field.name, value})
	}

	if in.ImageURL.Present {
		var value *string
		if in.ImageURL.Value != nil {
			s := strings.TrimSpace(*in.ImageURL.Value)
			if s != "" {
				u, err := url.Parse(s)
				if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Hostname() == "" || u.User != nil || len(s) > 2048 {
					return nil, errors.New("image_url must be a valid HTTP or HTTPS URL (maximum 2048 bytes)")
				}
				value = &s
			}
		}
		fields = append(fields, articleField{"image_url", value})
	}

	if in.ThreadID.Present {
		if in.ThreadID.Value != nil && *in.ThreadID.Value <= 0 {
			return nil, errors.New("thread_id must be a positive integer or null")
		}
		fields = append(fields, articleField{"thread_id", in.ThreadID.Value})
	}

	if len(fields) == 0 {
		return nil, errors.New("no article fields supplied")
	}
	return fields, nil
}

// Supports Hebrew and other Unicode letters/numbers in slugs.
func validArticleSlug(s string) bool {
	if s == "" || s == "new" || strings.HasPrefix(s, "-") || strings.HasSuffix(s, "-") || strings.Contains(s, "--") {
		return false
	}
	for _, r := range s {
		if r != '-' && !unicode.IsLetter(r) && !unicode.IsNumber(r) && !unicode.IsMark(r) {
			return false
		}
	}
	return true
}

func (h *Handler) articleDecode(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, articleMaxBody)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dst); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "Request body too large", http.StatusRequestEntityTooLarge)
		} else {
			http.Error(w, "Invalid JSON: "+err.Error(), http.StatusBadRequest)
		}
		return false
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "Request body too large", http.StatusRequestEntityTooLarge)
		} else {
			http.Error(w, "Request must contain one JSON object", http.StatusBadRequest)
		}
		return false
	}
	return true
}

func (h *Handler) articleJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		h.Logger.Error("encode article response", "error", err)
	}
}

func (h *Handler) articleError(w http.ResponseWriter, operation string, err error) {
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "Article not found", http.StatusNotFound)
		return
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505":
			http.Error(w, "Slug or discussion thread already in use", http.StatusConflict)
			return
		case "23503":
			http.Error(w, "Invalid article author or discussion thread", http.StatusBadRequest)
			return
		case "23514":
			if pgErr.ConstraintName == "articles_published_content_check" {
				http.Error(w, "Published articles must have content", http.StatusBadRequest)
			} else {
				http.Error(w, "Article violates a database constraint", http.StatusBadRequest)
			}
			return
		}
	}
	h.Logger.Error(operation, "error", err)
	http.Error(w, "Internal server error", http.StatusInternalServerError)
}

func (h *Handler) articleAuthenticate(w http.ResponseWriter, r *http.Request) (models.User, bool) {
	w.Header().Set("Cache-Control", "no-store")
	user, err := h.Auth.GetUser(r)
	if err != nil {
		if errors.Is(err, auth.ErrUnauthorized) {
			w.Header().Set("WWW-Authenticate", "Bearer")
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
		} else {
			h.Logger.Error("article authentication", "error", err)
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return models.User{}, false
	}
	return user, true
}

// Read the current role from the database for staff-only article operations.
func (h *Handler) articleRequireRole(w http.ResponseWriter, r *http.Request, adminOnly bool) bool {
	user, ok := h.articleAuthenticate(w, r)
	if !ok {
		return false
	}

	var role string
	err := h.DB.QueryRow(r.Context(), `
		SELECT role
		FROM public.profiles
		WHERE id = $1 AND auth_user_id = $1
	`, user.ID).Scan(&role)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return false
	}
	if err != nil {
		h.Logger.Error("read article role", "error", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return false
	}
	if role != "admin" && (adminOnly || role != "moderator") {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return false
	}
	return true
}

func articlePathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		http.Error(w, "Invalid article ID", http.StatusBadRequest)
		return 0, false
	}
	return id, true
}

func articlePage(w http.ResponseWriter, r *http.Request) (int64, bool) {
	value := r.URL.Query().Get("page")
	if value == "" {
		return 1, true
	}
	page, err := strconv.ParseInt(value, 10, 64)
	if err != nil || page < 1 || page > 1_000_000 {
		http.Error(w, "Invalid page", http.StatusBadRequest)
		return 0, false
	}
	return page, true
}

// The alias a is either public.articles or a data-modifying CTE's RETURNING rows.
// Lists select NULL instead of reading article body HTML.
func articleSelect(includeContent bool) string {
	content := "NULL::text"
	if includeContent {
		content = "a.content"
	}
	return `SELECT
		a.id,
		a.author_id::text,
		COALESCE(p.name, 'Deleted user'),
		COALESCE(p.image_url, ''),
		a.thread_id,
		t.forum_id,
		a.title,
		a.slug,
		a.summary,
		` + content + `,
		a.image_url,
		a.status,
		a.views,
		a.published_at,
		a.created_at,
		a.updated_at
	`
}

const articleJoins = `
	LEFT JOIN public.profiles AS p ON p.id = a.author_id
	LEFT JOIN public.threads AS t ON t.id = a.thread_id
`

func scanArticle(row interface{ Scan(...any) error }) (ArticleResponse, error) {
	var a ArticleResponse
	err := row.Scan(
		&a.ID, &a.AuthorID, &a.AuthorName, &a.AuthorImage,
		&a.ThreadID, &a.ForumID, &a.Title, &a.Slug, &a.Summary,
		&a.Content, &a.ImageURL, &a.Status, &a.Views,
		&a.PublishedAt, &a.CreatedAt, &a.UpdatedAt,
	)
	return a, err
}

// GET /api/articles?page=1
func (h *Handler) GetArticles(w http.ResponseWriter, r *http.Request) {
	h.listArticles(w, r, false)
}

// GET /api/admin/articles?page=1&status=draft
// status is optional: draft, published, or all when omitted.
func (h *Handler) GetAdminArticles(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdminPassword(w, r, r.Header.Get("X-Admin-Password"), false) || !h.articleRequireRole(w, r, false) {
		return
	}
	h.listArticles(w, r, true)
}

func (h *Handler) listArticles(w http.ResponseWriter, r *http.Request, admin bool) {
	page, ok := articlePage(w, r)
	if !ok {
		return
	}

	// These SQL fragments are selected from constants, not client input.
	where := " WHERE a.status = 'published'"
	order := " ORDER BY a.published_at DESC, a.id DESC"
	if admin {
		order = " ORDER BY a.updated_at DESC, a.id DESC"
		switch r.URL.Query().Get("status") {
		case "":
			where = ""
		case "draft":
			where = " WHERE a.status = 'draft'"
		case "published":
			where = " WHERE a.status = 'published'"
		default:
			http.Error(w, "Invalid article status", http.StatusBadRequest)
			return
		}
	}

	ctx := r.Context()
	var total int64
	if err := h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM public.articles AS a`+where).Scan(&total); err != nil {
		h.articleError(w, "count articles", err)
		return
	}
	rows, err := h.DB.Query(ctx, articleSelect(false)+`FROM public.articles AS a`+articleJoins+where+order+` LIMIT $1 OFFSET $2`,
		articlePageSize, (page-1)*articlePageSize)
	if err != nil {
		h.articleError(w, "list articles", err)
		return
	}
	defer rows.Close()

	articles := make([]ArticleResponse, 0, articlePageSize)
	for rows.Next() {
		a, err := scanArticle(rows)
		if err != nil {
			h.articleError(w, "scan article", err)
			return
		}
		articles = append(articles, a)
	}
	if err := rows.Err(); err != nil {
		h.articleError(w, "iterate articles", err)
		return
	}

	totalPages := total / articlePageSize
	if total%articlePageSize != 0 {
		totalPages++
	}
	h.articleJSON(w, http.StatusOK, ArticleListResponse{
		Articles: articles, Page: page, PageSize: articlePageSize,
		Total: total, TotalPages: totalPages,
	})
}

// GET /api/articles/{slug}
// Increment views atomically and return only a published article.
func (h *Handler) GetArticle(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	slug := r.PathValue("slug")
	if !validArticleSlug(slug) || utf8.RuneCountInString(slug) > 300 {
		http.Error(w, "Article not found", http.StatusNotFound)
		return
	}
	query := `WITH changed AS (
		UPDATE public.articles
		SET views = views + 1
		WHERE slug = $1 AND status = 'published'
		RETURNING *
	) ` + articleSelect(true) + `FROM changed AS a` + articleJoins

	// ServeMux also matches HEAD requests to GET routes. Do not count them.
	if r.Method == http.MethodHead {
		query = articleSelect(true) + `FROM public.articles AS a` + articleJoins +
			` WHERE a.slug = $1 AND a.status = 'published'`
	}

	a, err := scanArticle(h.DB.QueryRow(r.Context(), query, slug))
	if err != nil {
		h.articleError(w, "get published article", err)
		return
	}
	h.articleJSON(w, http.StatusOK, a)
}

// GET /api/admin/articles/{id}
// Returns drafts as well; administrative reads do not increment views.
func (h *Handler) GetAdminArticle(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdminPassword(w, r, r.Header.Get("X-Admin-Password"), false) || !h.articleRequireRole(w, r, false) {
		return
	}
	id, ok := articlePathID(w, r)
	if !ok {
		return
	}
	a, err := scanArticle(h.DB.QueryRow(r.Context(), articleSelect(true)+`FROM public.articles AS a`+articleJoins+` WHERE a.id = $1`, id))
	if err != nil {
		h.articleError(w, "get admin article", err)
		return
	}
	h.articleJSON(w, http.StatusOK, a)
}

// GET /api/articles/{id}/edit
// Authors and staff can open the editor without incrementing article views.
func (h *Handler) GetEditableArticle(w http.ResponseWriter, r *http.Request) {
	user, ok := h.articleAuthenticate(w, r)
	if !ok {
		return
	}
	id, ok := articlePathID(w, r)
	if !ok {
		return
	}
	query := articleSelect(true) + `FROM public.articles AS a` + articleJoins + `
		WHERE a.id = $1 AND (a.author_id = $2 OR $3::boolean)`
	a, err := scanArticle(h.DB.QueryRow(r.Context(), query, id, user.ID, canModerateContent(user.Role)))
	if err != nil {
		h.articleError(w, "get editable article", err)
		return
	}
	h.articleJSON(w, http.StatusOK, a)
}

// POST /api/articles
// New articles are always drafts. author_id comes from the authenticated user.
func (h *Handler) CreateArticle(w http.ResponseWriter, r *http.Request) {
	user, ok := h.articleAuthenticate(w, r)
	if !ok {
		return
	}
	var in articleInput
	if !h.articleDecode(w, r, &in) {
		return
	}
	fields, err := in.fields(true)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	columns := []string{"author_id", "status"}
	placeholders := []string{"$1::uuid", "'draft'"}
	args := []any{user.ID}
	for _, field := range fields {
		columns = append(columns, field.column)
		args = append(args, field.value)
		placeholders = append(placeholders, fmt.Sprintf("$%d", len(args)))
	}
	query := `WITH changed AS (
		INSERT INTO public.articles (` + strings.Join(columns, ", ") + `)
		VALUES (` + strings.Join(placeholders, ", ") + `)
		RETURNING *
	) ` + articleSelect(true) + `FROM changed AS a` + articleJoins

	a, err := scanArticle(h.DB.QueryRow(r.Context(), query, args...))
	if err != nil {
		h.articleError(w, "create article", err)
		return
	}
	if user.Role == "admin" || user.Role == "moderator" {
		w.Header().Set("Location", fmt.Sprintf("/api/admin/articles/%d", a.ID))
	}
	h.articleJSON(w, http.StatusCreated, a)
}

// PATCH /api/articles/{id}
// Only supplied fields change. Explicit null clears image_url or thread_id.
// Status, author, views and timestamps cannot be written through this endpoint.
func (h *Handler) UpdateArticle(w http.ResponseWriter, r *http.Request) {
	user, ok := h.articleAuthenticate(w, r)
	if !ok {
		return
	}
	id, ok := articlePathID(w, r)
	if !ok {
		return
	}
	var in articleInput
	if !h.articleDecode(w, r, &in) {
		return
	}
	fields, err := in.fields(false)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	sets := make([]string, 0, len(fields))
	args := []any{id, user.ID, canModerateContent(user.Role)}
	for _, field := range fields {
		args = append(args, field.value)
		sets = append(sets, fmt.Sprintf("%s = $%d", field.column, len(args)))
	}
	query := `WITH changed AS (
		UPDATE public.articles SET ` + strings.Join(sets, ", ") + `
		WHERE id = $1 AND (author_id = $2 OR $3::boolean)
		RETURNING *
	) ` + articleSelect(true) + `FROM changed AS a` + articleJoins

	a, err := scanArticle(h.DB.QueryRow(r.Context(), query, args...))
	if err != nil {
		h.articleError(w, "update article", err)
		return
	}
	h.articleJSON(w, http.StatusOK, a)
}

// DELETE /api/articles/{id}
// Deletes the article only, not its optional discussion thread.
func (h *Handler) DeleteArticle(w http.ResponseWriter, r *http.Request) {
	if !h.articleRequireRole(w, r, true) {
		return
	}
	id, ok := articlePathID(w, r)
	if !ok {
		return
	}
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM public.articles WHERE id = $1`, id)
	if err != nil {
		h.articleError(w, "delete article", err)
		return
	}
	if tag.RowsAffected() == 0 {
		http.Error(w, "Article not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// POST /api/articles/{id}/publish
func (h *Handler) PublishArticle(w http.ResponseWriter, r *http.Request) {
	h.setArticlePublication(w, r, true)
}

// POST /api/articles/{id}/unpublish
func (h *Handler) UnpublishArticle(w http.ResponseWriter, r *http.Request) {
	h.setArticlePublication(w, r, false)
}

func (h *Handler) setArticlePublication(w http.ResponseWriter, r *http.Request, publish bool) {
	if !h.articleRequireRole(w, r, true) {
		return
	}
	id, ok := articlePathID(w, r)
	if !ok {
		return
	}

	// Lock the article so repeated requests do not reset published_at or updated_at.
	ctx := r.Context()
	tx, err := h.DB.Begin(ctx)
	if err != nil {
		h.articleError(w, "begin publication transaction", err)
		return
	}
	defer tx.Rollback(ctx)

	var currentStatus string
	err = tx.QueryRow(ctx, `SELECT status FROM public.articles WHERE id = $1 FOR UPDATE`, id).Scan(&currentStatus)
	if err != nil {
		h.articleError(w, "lock article", err)
		return
	}

	target := "draft"
	if publish {
		target = "published"
	}
	if currentStatus != target {
		_, err = tx.Exec(ctx, `
			UPDATE public.articles
			SET status = $2::text,
				published_at = CASE WHEN $2::text = 'published' THEN clock_timestamp() ELSE NULL END
			WHERE id = $1
		`, id, target)
		if err != nil {
			h.articleError(w, "change article publication status", err)
			return
		}
	}

	a, err := scanArticle(tx.QueryRow(ctx, articleSelect(true)+`FROM public.articles AS a`+articleJoins+` WHERE a.id = $1`, id))
	if err != nil {
		h.articleError(w, "read publication result", err)
		return
	}
	if err := tx.Commit(ctx); err != nil {
		h.articleError(w, "commit article publication", err)
		return
	}
	h.articleJSON(w, http.StatusOK, a)
}
