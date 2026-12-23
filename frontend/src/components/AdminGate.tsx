import { useState, type SubmitEvent } from "react";
import { Outlet } from "react-router-dom";
import { AdminRolesError, verifyAdminPassword } from "../fetchMethods/adminRoles";

export default function AdminGate() {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function unlock(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const supplied = new FormData(event.currentTarget).get("password") as string;
    setPending(true);
    setError("");
    try {
      await verifyAdminPassword(supplied);
      setPassword(supplied);
    } catch (cause) {
      if (cause instanceof AdminRolesError && cause.status === 401) {
        setError("סיסמת הניהול שגויה.");
      } else if (cause instanceof AdminRolesError && cause.status === 429) {
        const minutes = Math.ceil(cause.retryAfterSeconds / 60);
        const wait = minutes > 0
          ? new Intl.RelativeTimeFormat("he").format(minutes, "minute")
          : "מאוחר יותר";
        setError(`יותר מדי ניסיונות כניסה. יש לנסות שוב ${wait}.`);
      } else if (cause instanceof AdminRolesError && cause.status === 503) {
        setError("סיסמת הניהול טרם הוגדרה בשרת.");
      } else {
        setError("הכניסה נכשלה. יש לנסות שוב.");
      }
    } finally {
      setPending(false);
    }
  }

  if (password) {
    return (
      <>
        <div dir="rtl" className="mx-auto flex max-w-5xl justify-end px-4 pt-4">
          <button
            type="button"
            className="rounded bg-surface-muted px-4 py-2 text-primary hover:bg-surface-hover"
            onClick={() => setPassword("")}
          >
            נעל את אזור הניהול
          </button>
        </div>
        <Outlet context={password} />
      </>
    );
  }

  return (
    <section dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
      <h1 className="mb-4 text-2xl font-bold">כניסה לאזור הניהול</h1>
      <form
        method="post"
        onSubmit={unlock}
        className="max-w-md space-y-4 rounded-lg border border-line bg-content p-4"
      >
        <label className="block">
          <span className="mb-2 block">סיסמת ניהול</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            dir="ltr"
            required
            disabled={pending}
            className="w-full rounded border border-field bg-surface-muted px-3 py-2 text-primary focus:border-accent"
          />
        </label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button
          type="submit"
          className="rounded theme-action px-4 py-2 hover:bg-action-hover disabled:opacity-50"
          disabled={pending}
        >
          {pending ? "בודק סיסמה..." : "כניסה"}
        </button>
      </form>
    </section>
  );
}
