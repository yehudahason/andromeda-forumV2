package server

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/yehudahason/andromeda-forumV2/backend/internal/ratelimit"
)

const (
	pageRequestLimit  = 30
	pageRequestWindow = time.Minute
)

type pageRateLimiter struct {
	clientIPs   ratelimit.ClientIPResolver
	mu          sync.Mutex
	clock       func() time.Time
	clients     map[string][]time.Time
	nextCleanup time.Time
}

func PageRateLimitMiddleware(next http.Handler, clientIPs ratelimit.ClientIPResolver) http.Handler {
	limiter := &pageRateLimiter{clientIPs: clientIPs, clock: time.Now, clients: make(map[string][]time.Time)}
	return limiter.wrap(next)
}

func (l *pageRateLimiter) wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Account lookup maintains the sign-in state independently of page loads.
		if (r.Method == http.MethodGet || r.Method == http.MethodHead) &&
			strings.HasPrefix(r.URL.Path, "/api/") && r.URL.Path != "/api/me" {
			if wait := l.check(l.clientIPs.ClientIP(r)); wait > 0 {
				ratelimit.Reject(w, wait, "בוצעו יותר מדי בקשות. יש להמתין לפני טעינת עמוד נוסף.")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (l *pageRateLimiter) check(client string) time.Duration {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := l.clock()
	cutoff := now.Add(-pageRequestWindow)
	if !now.Before(l.nextCleanup) {
		for key, requests := range l.clients {
			if !requests[len(requests)-1].After(cutoff) {
				delete(l.clients, key)
			}
		}
		l.nextCleanup = now.Add(pageRequestWindow)
	}

	requests := l.clients[client]
	firstRecent := 0
	for firstRecent < len(requests) && !requests[firstRecent].After(cutoff) {
		firstRecent++
	}
	requests = requests[firstRecent:]
	if len(requests) >= pageRequestLimit {
		return requests[0].Add(pageRequestWindow).Sub(now)
	}
	l.clients[client] = append(requests, now)
	return 0
}
