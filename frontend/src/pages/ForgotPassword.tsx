import { useState } from "react";
import { supabase } from "../lib/supabase";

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
    <main className="min-h-screen w-full flex flex-col">
      <form
        dir="ltr"
        onSubmit={handleSubmit}
        className="flex mt-8 flex-col w-[300px] text-white gap-4 max-w-md mx-auto p-4"
      >
        <h1 className="text-2xl text-center font-bold">Forgot Password</h1>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="border w-full rounded p-2"
          required
        />

        <button
          disabled={loading}
          className="bg-sky-600 text-white w-full p-2 rounded"
        >
          {loading ? "Sending..." : "Reset Password"}
        </button>

        {message && <p>{message}</p>}
      </form>
    </main>
  );
}
