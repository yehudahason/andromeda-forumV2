import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Link } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setReady(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Password updated successfully!");
  }

  return (
    <main className="flex min-h-screen w-full flex-col p-4">
      <div className="self-end">
        <ThemeToggle />
      </div>
      <form
        dir="ltr"
        lang="en"
        onSubmit={handleSubmit}
        className="mx-auto mt-8 flex w-full max-w-md flex-col gap-4 rounded-2xl border border-line bg-content p-6"
      >
        <h1 className="text-2xl text-center font-bold">Reset Password</h1>

        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
          className="rounded border border-field bg-inset p-2 focus:border-accent"
          minLength={8}
          autoComplete="new-password"
          required
        />

        <button
          disabled={loading || !ready}
          className="theme-action rounded p-2 hover:bg-action-hover disabled:opacity-50"
        >
          {loading ? "Updating..." : "Update Password"}
        </button>

        {!ready && <p role="status">Waiting for a valid session.</p>}

        <p role="status" className="empty:hidden">{message}</p>

        <Link
          className="w-fit rounded p-2 text-accent hover:underline"
          to="/"
        >
          Go to Home
        </Link>
      </form>
    </main>
  );
}
