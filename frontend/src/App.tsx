import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import About from "./pages/About";
import NotFound from "./pages/NotFound";
import ForumPage from "./pages/ForumPage";
import ThreadPage from "./pages/ThreadPage";
import NewThread from "./pages/NewThread";
import NewReply from "./pages/NewReply";
// import AuthGuard from "./components/Guard";
import NewPrivateMessage from "./pages/NewPrivateMessage";
import EditThread from "./pages/EditThread";
import EditReply from "./pages/EditReply";
import NewPosts from "./pages/NewPosts";
import ForumSearch from "./pages/ForumSearch";
import { useEffect } from "react";
import { useUserStore } from "./stores/userStore";
import { supabase } from "./lib/supabase";
import { getMe } from "./lib/getMe";
import AuthPage from "./pages/AuthPage";
import NewPrivateThread from "./pages/NewPrivateThread";
import PrivateInbox from "./pages/PrivateInbox";
import PrivateThread from "./pages/PrivateThread";
import AllNotification from "./pages/AllNotification";
import OpenNotification from "./pages/OpenNotification";
import UserThreads from "./pages/UserThreads";
import UserReplies from "./pages/UserReplies";
import CiteReply from "./pages/CiteReply";
import MainLayout from "./components/MainLayout";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import NewArticle from "./pages/NewArticle";
import AdminPanel from "./pages/AdminPanel";
import AdminArticles from "./pages/AdminArticles";
import AdminUsers from "./pages/AdminUsers";
import AdminGate from "./components/AdminGate";
import Articles from "./pages/Articles";
import ArticlePage from "./pages/ArticlePage";
import DraftArticlePage from "./pages/DraftArticlePage";
import EditArticle from "./pages/EditAritcle";
import ImageUpload from "./components/ImageUpload";

export default function App() {
  const setUser = useUserStore((state) => state.setUser);
  useEffect(() => {
    async function loadSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        // navigate("/auth", { replace: true });
        console.log("No session");
        return;
      }

      if (window.location.pathname === "/") {
        const notificationID = sessionStorage.getItem("notification-after-login");
        if (notificationID) {
          sessionStorage.removeItem("notification-after-login");
          if (/^[1-9]\d*$/.test(notificationID)) {
            window.location.replace(`/notification/${notificationID}`);
            return;
          }
        }
      }

      await setMe();
      // console.log(await getMe());
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        return;
      }
      setMe();
    });
    async function setMe() {
      setUser(await getMe());
    }
    return () => {
      subscription.unsubscribe();
    };
  }, [setUser]);

  useEffect(() => {
    async function loadUser() {
      try {
        const result = await getMe();
        // console.log("getMe:", result);

        if (result) {
          setUser(result);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("loadUser:", error);
        setUser(null);
      }
    }

    loadUser();
  }, [setUser]);
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/forum/:f" element={<ForumPage />} />
        <Route path="/newposts" element={<NewPosts />} />
        <Route path="/search" element={<ForumSearch />} />
        <Route path="/privatethread/:userid" element={<NewPrivateThread />} />
        <Route path="/privatemessage/:tid" element={<NewPrivateMessage />} />
        <Route path="/forum/:f/:t" element={<ThreadPage />} />
        <Route path="/inbox/" element={<PrivateInbox />} />
        <Route path="/notification/" element={<AllNotification />} />
        <Route path="/notification/:notificationID" element={<OpenNotification />} />
        <Route path="/private/:tid" element={<PrivateThread />} />
        <Route path="/users/:userId/threads" element={<UserThreads />} />
        <Route path="/users/:userId/replies" element={<UserReplies />} />
        <Route
          path="/post/:f"
          element={
            // <AuthGuard>
            <NewThread />
            // </AuthGuard>
          }
        />
        <Route
          path="/editThread/:f/:t"
          element={
            // <AuthGuard>
            <EditThread />
            // </AuthGuard>
          }
        />
        <Route
          path="/post/:f/:t"
          element={
            // <AuthGuard>
            <NewReply />
            // </AuthGuard>
          }
        />
        <Route
          path="/editReply/:f/:t/:id"
          element={
            // <AuthGuard>
            <EditReply />
            // </AuthGuard>
          }
        />
        <Route path="/citeReply/:f/:t/:id" element={<CiteReply />} />
        <Route path="/about" element={<About />} />
        <Route path="/articles/post" element={<NewArticle />} />
        <Route
          path="/upload"
          element={<ImageUpload onUploaded={(url) => console.log(url)} />}
        />
        <Route path="/admin" element={<AdminGate />}>
          <Route index element={<AdminPanel />} />
          <Route path="articles" element={<AdminArticles />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="articles/:id" element={<DraftArticlePage />} />
        </Route>
        <Route path="/articles" element={<Articles />} />
        <Route path="/articles/drafts/:id" element={<DraftArticlePage />} />
        <Route path="/articles/:slug" element={<ArticlePage />} />
        <Route path="/editarticle/:slug/:id" element={<EditArticle />} />
      </Route>
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
