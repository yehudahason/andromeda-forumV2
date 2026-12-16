package handlers

func canModerateContent(role string) bool {
	return role == "admin" || role == "moderator"
}
