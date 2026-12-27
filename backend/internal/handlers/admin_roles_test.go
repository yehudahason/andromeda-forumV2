package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/yehudahason/andromeda-forumV2/backend/internal/ratelimit"
)

func TestAdminEndpointsRequireAdminPassword(t *testing.T) {
	for _, tc := range []struct {
		name     string
		password string
		header   string
		status   int
	}{
		{"unconfigured", "", "", http.StatusServiceUnavailable},
		{"missing", "configured-secret", "", http.StatusUnauthorized},
		{"incorrect", "configured-secret", "Bearer wrong", http.StatusUnauthorized},
		{"wrong scheme", "configured-secret", "Basic configured-secret", http.StatusUnauthorized},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("ADMIN_PASSWORD", tc.password)
			handler := &Handler{}
			for _, endpoint := range []http.HandlerFunc{handler.VerifyAdminPassword, handler.ListRoleUsers, handler.SetUserRole} {
				request := httptest.NewRequest(http.MethodGet, "/", nil)
				request.Header.Set("Authorization", tc.header)
				response := httptest.NewRecorder()
				endpoint(response, request)
				if response.Code != tc.status {
					t.Errorf("status = %d, want %d", response.Code, tc.status)
				}
			}
		})
	}
}

func TestAdminUnlockLimitsAllSubmissionsFromSameIP(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	handler := &Handler{}
	request := httptest.NewRequest(http.MethodPost, "/api/admin/unlock", nil)
	request.Header.Set("Authorization", "Bearer configured-secret")
	request.RemoteAddr = "192.0.2.1:1000"
	for range 5 {
		response := httptest.NewRecorder()
		handler.VerifyAdminPassword(response, request)
		if response.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204", response.Code)
		}
	}

	request.RemoteAddr = "192.0.2.1:2000"
	request.Header.Set("X-Forwarded-For", "192.0.2.2")
	response := httptest.NewRecorder()
	handler.VerifyAdminPassword(response, request)
	if response.Code != http.StatusTooManyRequests || response.Header().Get("Retry-After") == "" {
		t.Fatalf("got status %d and headers %v, want 429 and Retry-After", response.Code, response.Header())
	}

	// A role update still reaches its normal validation after the fifth unlock.
	response = httptest.NewRecorder()
	handler.SetUserRole(response, request)
	if response.Code != http.StatusBadRequest {
		t.Fatalf("role update status = %d, want 400 for a missing user ID", response.Code)
	}

	request.RemoteAddr = "192.0.2.2:1000"
	response = httptest.NewRecorder()
	handler.VerifyAdminPassword(response, request)
	if response.Code != http.StatusNoContent {
		t.Fatalf("different IP status = %d, want 204", response.Code)
	}
}

func TestAdminPasswordFailuresShareLimitAcrossEndpoints(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	handler := &Handler{}
	request := httptest.NewRequest(http.MethodPost, "/", nil)
	request.Header.Set("Authorization", "Bearer wrong")
	request.Header.Set("X-Admin-Password", "wrong")
	for _, endpoint := range []http.HandlerFunc{
		handler.VerifyAdminPassword, handler.ListRoleUsers, handler.SetUserRole,
		handler.GetAdminArticles, handler.GetAdminArticle,
	} {
		response := httptest.NewRecorder()
		endpoint(response, request)
		if response.Code != http.StatusUnauthorized {
			t.Fatalf("status = %d, want 401", response.Code)
		}
	}
	request.Header.Set("Authorization", "Bearer configured-secret")
	response := httptest.NewRecorder()
	handler.VerifyAdminPassword(response, request)
	if response.Code != http.StatusTooManyRequests {
		t.Fatalf("status = %d, want 429 even with the correct password", response.Code)
	}
}

func TestAdminPasswordLimitExpiresInARollingHour(t *testing.T) {
	var limiter adminPasswordLimiter
	start := time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC)
	now := start
	clock := func() time.Time { return now }
	for range 5 {
		if got := limiter.check("192.0.2.1", true, false, clock); got != 0 {
			t.Fatalf("unexpected wait of %v", got)
		}
		now = now.Add(time.Minute)
	}
	now = start.Add(59 * time.Minute)
	if got := limiter.check("192.0.2.1", true, true, clock); got != time.Minute {
		t.Fatalf("wait = %v, want one minute", got)
	}
	now = start.Add(time.Hour)
	if got := limiter.check("192.0.2.1", true, false, clock); got != 0 {
		t.Fatalf("wait = %v, want no wait once the first attempt expires", got)
	}
	if got := limiter.check("192.0.2.1", true, true, clock); got != time.Minute {
		t.Fatalf("wait = %v, want one minute until the second attempt expires", got)
	}
}

func TestVerifyAdminPassword(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	handler := &Handler{}
	request := httptest.NewRequest(http.MethodPost, "/api/admin/unlock", nil)
	request.Header.Set("Authorization", "Bearer configured-secret")
	response := httptest.NewRecorder()
	handler.VerifyAdminPassword(response, request)

	if response.Code != http.StatusNoContent || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("got status %d and headers %v, want an uncached 204", response.Code, response.Header())
	}
}

func TestAdminArticleEndpointsRequirePasswordBeforeAccountAuth(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	handler := &Handler{}
	for _, endpoint := range []http.HandlerFunc{handler.GetAdminArticles, handler.GetAdminArticle} {
		for _, password := range []string{"", "wrong"} {
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			request.Header.Set("Authorization", "Bearer account-token")
			request.Header.Set("X-Admin-Password", password)
			response := httptest.NewRecorder()
			endpoint(response, request)
			if response.Code != http.StatusUnauthorized {
				t.Errorf("status = %d, want %d", response.Code, http.StatusUnauthorized)
			}
		}
	}
}

func TestSetUserRoleRejectsInvalidRoleBeforeDatabaseAccess(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	handler := &Handler{}
	request := httptest.NewRequest(http.MethodPatch, "/", strings.NewReader(`{"role":"owner"}`))
	request.SetPathValue("id", "fdcf07ed-5030-4ae6-b7d1-b4fd33903ede")
	request.Header.Set("Authorization", "Bearer configured-secret")
	response := httptest.NewRecorder()

	handler.SetUserRole(response, request)

	if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), "Role must be") {
		t.Errorf("got status %d and body %q, want invalid role response", response.Code, response.Body.String())
	}
}

func TestAdminPasswordLimitSeparatesVisitorsBehindTrustedProxy(t *testing.T) {
	t.Setenv("ADMIN_PASSWORD", "configured-secret")
	clientIPs, err := ratelimit.NewClientIPResolver("172.18.0.2")
	if err != nil {
		t.Fatal(err)
	}
	handler := &Handler{clientIPs: clientIPs}
	verify := func(peer, visitor, password string) int {
		r := httptest.NewRequest(http.MethodPost, "/api/admin/unlock", nil)
		r.RemoteAddr = peer
		r.Header.Set("X-Real-IP", visitor)
		r.Header.Set("Authorization", "Bearer "+password)
		w := httptest.NewRecorder()
		handler.VerifyAdminPassword(w, r)
		return w.Code
	}
	for range 5 {
		if got := verify("172.18.0.2:1000", "192.0.2.1", "wrong"); got != http.StatusUnauthorized {
			t.Fatalf("status = %d, want 401", got)
		}
	}
	if got := verify("172.18.0.2:2000", "192.0.2.1", "configured-secret"); got != http.StatusTooManyRequests {
		t.Fatalf("same visitor status = %d, want 429", got)
	}
	if got := verify("192.0.2.1:3000", "192.0.2.99", "configured-secret"); got != http.StatusTooManyRequests {
		t.Fatalf("same visitor connecting directly status = %d, want 429", got)
	}
	if got := verify("172.18.0.2:2000", "192.0.2.2", "configured-secret"); got != http.StatusNoContent {
		t.Fatalf("other visitor status = %d, want 204", got)
	}
	for range 5 {
		if got := verify("172.18.0.3:1000", "192.0.2.2", "wrong"); got != http.StatusUnauthorized {
			t.Fatalf("direct request status = %d, want 401", got)
		}
	}
	if got := verify("172.18.0.3:2000", "192.0.2.3", "configured-secret"); got != http.StatusTooManyRequests {
		t.Fatalf("untrusted proxy spoof status = %d, want 429", got)
	}
	if got := verify("172.18.0.2:2000", "172.18.0.3", "configured-secret"); got != http.StatusTooManyRequests {
		t.Fatalf("same direct client switching to proxy status = %d, want 429", got)
	}
}
