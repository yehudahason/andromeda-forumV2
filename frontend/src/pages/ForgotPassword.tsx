import { useState } from "react";
import { supabase } from "../lib/supabase";
import ThemeToggle from "../components/ThemeToggle";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    // console.log(redirectTo);
    setLoading(false);

    if (error) {
      setMessage("Unable to send reset email. Try again.");
      return;
    }

    setMessage("If the account exists, a reset link was sent.");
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
        <h1 className="text-2xl text-center font-bold">Forgot Password</h1>

        <label htmlFor="reset-email">Email</label>
        <input
          id="reset-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full rounded border border-field bg-inset p-2 focus:border-accent"
          required
        />

        <button
          disabled={loading}
          className="theme-action w-full rounded p-2 hover:bg-action-hover disabled:opacity-50"
        >
          {loading ? "Sending..." : "Reset Password"}
        </button>

        <p role="status" className="empty:hidden">{message}</p>
      </form>
    </main>
  );
}
