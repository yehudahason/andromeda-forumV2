package server

import (
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestPageRateLimitSharesBudgetAcrossRoutesAndSessions(t *testing.T) {
	now := time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC)
	limiter := &pageRateLimiter{
		clock:   func() time.Time { return now },
		clients: make(map[string][]time.Time),
	}
	handler := CORSMiddleware(limiter.wrap(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})))
	fetch := func(method, path, addr, token string) *httptest.ResponseRecorder {
		t.Helper()
		request := httptest.NewRequest(method, path, nil)
		request.RemoteAddr = addr
		request.Header.Set("Origin", "http://localhost:5173")
		request.Header.Set("X-Forwarded-For", "192.0.2.99")
		if token != "" {
			request.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		return response
	}

	routes := []string{"/api/posts/latest?page=2", "/api/forums/1/threads?page=3", "/api/articles?page=4", "/api/private/threads?page=2"}
	for i := range 30 {
		response := fetch(http.MethodGet, routes[i%len(routes)], "192.0.2.1:1000", "")
		if response.Code != http.StatusNoContent {
			t.Fatalf("fetch %d: status = %d, want 204", i+1, response.Code)
		}
		now = now.Add(time.Second)
	}

	response := fetch(http.MethodGet, "/api/posts/latest?page=31", "192.0.2.1:2000", "account-token")
	if response.Code != http.StatusTooManyRequests || response.Header().Get("Retry-After") != "30" {
		t.Fatalf("fetch 31: got status %d and headers %v, want 429 and Retry-After 30", response.Code, response.Header())
	}
	if response.Header().Get("Access-Control-Allow-Origin") == "" || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("blocked response is missing CORS or cache headers: %v", response.Header())
	}
	if got := fetch(http.MethodHead, "/api/articles", "192.0.2.1:2000", "").Code; got != http.StatusTooManyRequests {
		t.Fatalf("HEAD status = %d, want 429", got)
	}
	for _, request := range []struct{ method, path, addr string }{
		{http.MethodGet, "/api/me", "192.0.2.1:1000"},
		{http.MethodPost, "/api/articles", "192.0.2.1:1000"},
		{http.MethodOptions, "/api/posts/latest", "192.0.2.1:1000"},
		{http.MethodGet, "/assets/app.js", "192.0.2.1:1000"},
		{http.MethodGet, "/api/posts/latest", "192.0.2.2:1000"},
	} {
		if got := fetch(request.method, request.path, request.addr, "").Code; got != http.StatusNoContent {
			t.Errorf("%s %s from %s: status = %d, want 204", request.method, request.path, request.addr, got)
		}
	}

	now = now.Add(30 * time.Second)
	if got := fetch(http.MethodGet, "/api/posts/latest?page=31", "192.0.2.1:2000", "account-token").Code; got != http.StatusNoContent {
		t.Fatalf("fetch after first slot expires: status = %d, want 204", got)
	}
	response = fetch(http.MethodGet, "/api/posts/latest?page=32", "192.0.2.1:2000", "account-token")
	if response.Code != http.StatusTooManyRequests || response.Header().Get("Retry-After") != "1" {
		t.Fatalf("fetch before second slot expires: got status %d and headers %v, want 429 and Retry-After 1", response.Code, response.Header())
	}
}

func TestPageRateLimitCapsConcurrentFetches(t *testing.T) {
	var calls atomic.Int32
	handler := PageRateLimitMiddleware(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls.Add(1)
		w.WriteHeader(http.StatusNoContent)
	}))
	var requests sync.WaitGroup
	start := make(chan struct{})
	for range 40 {
		requests.Go(func() {
			<-start
			request := httptest.NewRequest(http.MethodGet, "/api/posts/latest", nil)
			handler.ServeHTTP(httptest.NewRecorder(), request)
		})
	}
	close(start)
	requests.Wait()
	if got := calls.Load(); got != 30 {
		t.Fatalf("let %d concurrent fetches through, want 30", got)
	}
}
