package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRoleEndpointsRequireAdminPassword(t *testing.T) {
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
			for _, endpoint := range []http.HandlerFunc{handler.ListRoleUsers, handler.SetUserRole} {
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
