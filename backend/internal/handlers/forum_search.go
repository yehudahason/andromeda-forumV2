package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

type forumSearchResult struct {
	ThreadID  int64  `json:"thread_id"`
	ForumID   int64  `json:"forum_id"`
	ForumName string `json:"forum_name"`
	Title     string `json:"title"`
	Excerpt   string `json:"excerpt"`
	IsReply   bool   `json:"is_reply"`
}

const forumSearchSQL = `
	WITH search AS (
		SELECT to_tsquery('simple', string_agg(
			quote_literal(word) || CASE WHEN char_length(word) >= 3 THEN ':*' ELSE '' END,
			' & '
		)) AS query
		FROM unnest(tsvector_to_array(to_tsvector('simple', $1))) AS terms(word)
		HAVING count(*) > 0
	), matches AS (
		SELECT t.id AS thread_id, NULL::uuid AS reply_id,
			ts_rank(document.vector, s.query, 32) +
				CASE WHEN to_tsvector('simple', t.title) @@ s.query THEN 1 ELSE 0 END AS score
		FROM public.threads t
		CROSS JOIN search s
		CROSS JOIN LATERAL (
			SELECT to_tsvector('simple', t.title || ' ' || public.forum_search_text(t.content)) AS vector
		) document
		WHERE document.vector @@ s.query

		UNION ALL

		SELECT r.thread_id, r.id, ts_rank(document.vector, s.query, 32)
		FROM public.replies r
		CROSS JOIN search s
		CROSS JOIN LATERAL (
			SELECT to_tsvector('simple', public.forum_search_text(r.post)) AS vector
		) document
		WHERE document.vector @@ s.query
	), best_matches AS (
		SELECT DISTINCT ON (thread_id) thread_id, reply_id, score
		FROM matches
		ORDER BY thread_id, score DESC, reply_id NULLS FIRST
	), results AS (
		SELECT thread_id, reply_id, score
		FROM best_matches
		ORDER BY score DESC, thread_id DESC
		LIMIT $2 OFFSET $3
	)
	SELECT t.id, t.forum_id, f.name, t.title,
		left(replace(replace(ts_headline('simple', public.forum_search_text(coalesce(r.post, t.content)),
			s.query, 'MaxFragments=1, MinWords=8, MaxWords=30'), '<b>', ''), '</b>', ''), 420),
		m.reply_id IS NOT NULL
	FROM results m
	JOIN public.threads t ON t.id = m.thread_id
	JOIN public.forums f ON f.id = t.forum_id
	LEFT JOIN public.replies r ON r.id = m.reply_id
	CROSS JOIN search s
	ORDER BY m.score DESC, m.thread_id DESC
`

func (h *Handler) SearchForum(w http.ResponseWriter, r *http.Request) {
	const pageSize = 20

	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" || utf8.RuneCountInString(query) > 120 || strings.ContainsRune(query, 0) {
		http.Error(w, "Search must contain 1 to 120 characters", http.StatusBadRequest)
		return
	}

	page := int64(1)
	if value := r.URL.Query().Get("page"); value != "" {
		var err error
		page, err = strconv.ParseInt(value, 10, 32)
		if err != nil || page < 1 {
			http.Error(w, "Invalid page", http.StatusBadRequest)
			return
		}
	}

	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()

	rows, err := h.DB.Query(ctx, forumSearchSQL, query, pageSize+1, (page-1)*pageSize)
	if err != nil {
		h.Logger.Error("search forum", "error", err)
		http.Error(w, "Forum search failed", http.StatusInternalServerError)
		return
	}
	results, err := pgx.CollectRows(rows, pgx.RowToStructByPos[forumSearchResult])
	if err != nil {
		h.Logger.Error("read forum search results", "error", err)
		http.Error(w, "Forum search failed", http.StatusInternalServerError)
		return
	}

	hasNext := len(results) > pageSize
	if hasNext {
		results = results[:pageSize]
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(struct {
		Results []forumSearchResult `json:"results"`
		HasNext bool                `json:"has_next"`
	}{Results: results, HasNext: hasNext}); err != nil {
		h.Logger.Error("encode forum search results", "error", err)
	}
}
