package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAdminEndpointsRequireAdminPassword(t *testing.T) {
	handler := &Handler{}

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
