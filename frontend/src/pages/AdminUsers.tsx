import { useState, type SubmitEvent } from "react";
import {
  AdminRolesError,
  getRoleUsers,
  setUserRole,
  type RoleUser,
  type UserRole,
} from "../fetchMethods/adminRoles";
import { useUserStore } from "../stores/userStore";
import { supabase } from "../lib/supabase";

const roles: Record<UserRole, string> = {
  admin: "מנהל מערכת",
  moderator: "מנהל פורום",
  user: "משתמש",
  banned: "חסום",
};

const inputClass =
  "rounded border border-field bg-surface-muted px-3 py-2 text-primary focus:border-accent";
const buttonClass =
  "rounded theme-action px-4 py-2 hover:bg-action-hover disabled:opacity-50";

export default function AdminUsers() {
  const [password, setPassword] = useState("");
  const [users, setUsers] = useState<RoleUser[] | null>(null);
  const [pending, setPending] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function lock() {
    setPassword("");
    setUsers(null);
    setSearch("");
    setMessage("");
    setError("");
  }

  function showError(cause: unknown) {
    if (cause instanceof AdminRolesError) {
      if (cause.status === 401) {
        lock();
        setError("סיסמת הניהול שגויה. יש להזין את הסיסמה שוב.");
        return;
      }
      if (cause.status === 503) {
        lock();
        setError("סיסמת הניהול טרם הוגדרה בשרת.");
        return;
      }
      if (cause.status === 404) {
        setError("המשתמש לא נמצא. יש לפתוח מחדש את רשימת המשתמשים.");
        return;
      }
    }
    setError("הפעולה נכשלה. יש לנסות שוב.");
  }

  async function unlock(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      setUsers(await getRoleUsers(password));
    } catch (cause) {
      showError(cause);
    } finally {
      setPending(false);
    }
  }

  async function saveRole(event: SubmitEvent<HTMLFormElement>, user: RoleUser) {
    event.preventDefault();
    if (pending) return;
    const role = new FormData(event.currentTarget).get("role") as UserRole;
    if (role === user.role) return;

    setPending(true);
    setError("");
    setMessage("");
    try {
      await setUserRole(password, user.id, role);
      setUsers((current) =>
        current?.map((entry) =>
          entry.id === user.id ? { ...entry, role } : entry,
        ) ?? null,
      );
      const { user: signedInUser, setUser } = useUserStore.getState();
      if (signedInUser?.id === user.id) {
        if (role === "banned") {
          setUser(null);
          await supabase.auth.signOut({ scope: "local" });
        } else {
          setUser({ ...signedInUser, role });
        }
      }
      setMessage(`התפקיד של ${user.name} עודכן.`);
    } catch (cause) {
      showError(cause);
    } finally {
      setPending(false);
    }
  }

  const filter = search.trim().toLowerCase();
  const visibleUsers = users?.filter(
    ({ name, id }) => name.toLowerCase().includes(filter) || id.includes(filter),
  );

  return (
    <section dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">ניהול תפקידי משתמשים</h1>
        {users && (
          <button
            type="button"
            className="rounded bg-surface-muted px-4 py-2 hover:bg-surface-hover disabled:opacity-50"
            onClick={lock}
            disabled={pending}
          >
            נעל את דף הניהול
          </button>
        )}
      </div>

      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      {message && <p role="status" className="mb-4 text-success">{message}</p>}

      {visibleUsers ? (
        <>
          <label className="mb-4 block">
            <span className="mb-2 block">חיפוש לפי שם או מזהה משתמש</span>
            <input
              type="search"
              className={`${inputClass} w-full max-w-md`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <ul className="space-y-3">
            {visibleUsers.map((user) => (
              <li
                key={user.id}
                className="rounded-lg border border-line bg-content p-4"
              >
                <form
                  onSubmit={(event) => void saveRole(event, user)}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="wrap-break-word font-medium">{user.name}</p>
                    <p
                      dir="ltr"
                      className="wrap-break-word text-right text-xs text-subtle"
                    >
                      {user.id}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={`תפקיד של ${user.name}`}
                      name="role"
                      defaultValue={user.role}
                      disabled={pending}
                      className={inputClass}
                    >
                      {Object.entries(roles).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className={buttonClass} disabled={pending}>
                      שמור
                    </button>
                  </div>
                </form>
              </li>
            ))}
          </ul>
          {visibleUsers.length === 0 && <p>לא נמצאו משתמשים.</p>}
        </>
      ) : (
        <form
          onSubmit={(event) => void unlock(event)}
          className="max-w-md space-y-4 rounded-lg border border-line bg-content p-4"
        >
          <label className="block">
            <span className="mb-2 block">סיסמת ניהול</span>
            <input
              type="password"
              autoComplete="current-password"
              dir="ltr"
              required
              className={`${inputClass} w-full`}
              value={password}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button type="submit" className={buttonClass} disabled={pending}>
            {pending ? "טוען..." : "כניסה"}
          </button>
        </form>
      )}
    </section>
  );
}
