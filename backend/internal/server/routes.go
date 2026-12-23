package server

import (
	"net/http"

	"github.com/yehudahason/andromeda-forumV2/backend/internal/handlers"
)

func NewMux(h *handlers.Handler) *http.ServeMux {
	mux := http.NewServeMux()
	//Public Endpoints
	mux.HandleFunc("GET /api/forums", h.GetForums)
	mux.HandleFunc("GET /api/search", h.SearchForum)
	mux.HandleFunc("GET /api/forums/{forumID}/threads", h.GetThreads)
	mux.HandleFunc("GET /api/threads/{threadID}/replies", h.GetReplies)
	mux.HandleFunc("GET /api/threads/{threadID}", h.GetThreadByID)
	mux.HandleFunc("GET /api/replies/{replyID}", h.GetReplyByID)
	mux.HandleFunc("GET /api/posts/latest", h.GetLatestPosts)
	mux.HandleFunc("GET /api/replies/{threadID}/{replyID}/position", h.GetReplyPositionHandler)
	mux.HandleFunc("GET /api/users/{id}", h.GetUserByIDEndpoint)
	mux.HandleFunc("GET /api/users/{id}/threads", h.GetUserThreads)
	mux.HandleFunc("GET /api/users/{id}/replies", h.GetUserReplies)

	//Authorized endpoints

	mux.HandleFunc(
		"POST /api/private/threads/{threadID}/follow",
		h.FollowPrivateThreadHandler,
	)

	mux.HandleFunc(
		"DELETE /api/private/threads/{threadID}/follow",
		h.UnfollowPrivateThreadHandler,
	)
	mux.HandleFunc("DELETE /api/private/threads/{id}", h.DeletePrivateThread)
	mux.HandleFunc(
		"DELETE /api/private/threads",
		h.DeleteAllPrivateThreads,
	)
	mux.HandleFunc("PATCH /api/me/image", h.UpdateProfileImage)
	mux.HandleFunc("PUT /api/notifications/read-all", h.MarkAllNotificationsRead)
	mux.HandleFunc("GET /api/notifications", h.GetNotifications)
	mux.HandleFunc("GET /api/notifications/email-preferences", h.GetNotificationEmailPreferences)
	mux.HandleFunc("PUT /api/notifications/email-preferences", h.SetNotificationEmailPreferences)
	mux.HandleFunc("PUT /api/notifications/{id}/read", h.MarkNotificationRead)
	mux.HandleFunc("POST /api/threads/{threadID}/follow", h.FollowThreadHandler)
	mux.HandleFunc("DELETE /api/threads/{threadID}/follow", h.UnfollowThreadHandler)
	mux.HandleFunc("GET /api/threads/{threadID}/follow", h.GetIsThreadFollow)
	mux.HandleFunc("DELETE /api/forums/{forumID}", h.DeleteForum)
	mux.HandleFunc("POST /api/forums", h.CreateForum)
	mux.HandleFunc("PUT /api/forums/{forumID}", h.UpdateForum)
	mux.HandleFunc("DELETE /api/threads/{threadID}", h.DeleteThread)
	mux.HandleFunc("PUT /api/threads/{threadID}/sticky", h.SetThreadSticky)
	mux.HandleFunc("DELETE /api/replies/{replyID}", h.DeleteReply)
	mux.HandleFunc("POST /api/forums/{forumID}/threads", h.CreateThread)
	mux.HandleFunc("PUT /api/threads/{threadID}", h.UpdateThread)
	mux.HandleFunc("PUT /api/replies/{replyID}", h.UpdateReply)
	mux.HandleFunc("POST /api/upload", h.UploadImageHandler)
	mux.HandleFunc("GET /api/me", h.MeHandler)
	mux.HandleFunc(
		"POST /api/forums/{forumID}/threads/{threadID}/replies",
		h.CreateReply,
	)

	// Public articles
	mux.HandleFunc("GET /api/articles", h.GetArticles)
	mux.HandleFunc("GET /api/articles/{slug}", h.GetArticle)

	// Article management
	mux.HandleFunc("POST /api/articles", h.CreateArticle)
	mux.HandleFunc("GET /api/articles/{id}/edit", h.GetEditableArticle)
	mux.HandleFunc("PATCH /api/articles/{id}", h.UpdateArticle)
	mux.HandleFunc("DELETE /api/articles/{id}", h.DeleteArticle)

	// Administration
	mux.HandleFunc("POST /api/admin/unlock", h.VerifyAdminPassword)
	mux.HandleFunc("GET /api/admin/articles", h.GetAdminArticles)
	mux.HandleFunc("GET /api/admin/articles/{id}", h.GetAdminArticle)
	mux.HandleFunc("GET /api/admin/users", h.ListRoleUsers)
	mux.HandleFunc("PATCH /api/admin/users/{id}/role", h.SetUserRole)
	mux.HandleFunc("POST /api/admin/email", h.SendEmail)

	// Publication
	mux.HandleFunc("POST /api/articles/{id}/publish", h.PublishArticle)
	mux.HandleFunc("POST /api/articles/{id}/unpublish", h.UnpublishArticle)
	//Private messages endpionts
	h.RegisterPrivateRoutes(mux)
	return mux
}
