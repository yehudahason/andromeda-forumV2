import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Link } from "react-router-dom";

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
    <form
      dir="ltr"
      onSubmit={handleSubmit}
      className="flex text-white flex-col gap-4 max-w-md mx-auto p-4"
    >
      <h1 className="text-2xl text-center font-bold">Reset Password</h1>

      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="New password"
        className="border rounded p-2"
        minLength={8}
        autoComplete="new-password"
        required
      />

      <button
        disabled={loading || !ready}
        className="bg-sky-600 text-white p-2 rounded disabled:opacity-50"
      >
        {loading ? "Updating..." : "Update Password"}
      </button>

      {!ready && <p>Waiting for a valid session.</p>}

      {message && <p>{message}</p>}

      <Link
        className="text-white p-2 hover:opacity-70 bg-sky-500 rounded w-fit"
        to="/"
      >
        Go to Home
      </Link>
    </form>
  );
}
