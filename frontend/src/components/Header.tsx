import { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getMe } from "../lib/getMe.ts";
import { GetAvatar } from "../utils/GetAvatar.tsx";
import { useQuery } from "@tanstack/react-query";
import { useUserStore } from "../stores/userStore";
import { useSessionStore } from "../stores/sessionStore";
import { supabase } from "../lib/supabase.ts";
import { getNotifications } from "../fetchMethods/privateMessagesEndpoints/notificationFuncs.ts";
import { useQueryClient } from "@tanstack/react-query";
import { markAllNotificationsRead } from "../fetchMethods/privateMessagesEndpoints/notificationFuncs.ts";
import { formatDate } from "../utils/formatDate.ts";
import ThemeToggle from "./ThemeToggle.tsx";

const navigationLinks = [
  { to: "/", label: "פורומים" },
  { to: "/newposts", label: "מה חדש ?" },
  { to: "/articles", label: "בלוגים" },
  { to: "/admin/articles", label: "admin" },
  { to: "/about", label: "אודות" },
];

export default function Header() {
  const [tzurMenu, setTzurMenu] = useState<boolean>(false);
  const [notiMenu, setNotiMenu] = useState<boolean>(false);
  const [mailMenu, setMailMenu] = useState<boolean>(false);
  const [isMenu, setIsMenu] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const tzurRef = useRef<HTMLLIElement>(null);
  const notiRef = useRef<HTMLLIElement>(null);
  const mailRef = useRef<HTMLLIElement>(null);
  const menuRef = useRef<HTMLLIElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const mobileNavButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      const target = event.target as Node;

      if (!mobileNavRef.current?.contains(target)) {
        setMobileNavOpen(false);
      }

      if (
        !tzurRef.current?.contains(target) &&
        !notiRef.current?.contains(target) &&
        !mailRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setTzurMenu(false);
        setNotiMenu(false);
        setMailMenu(false);
        setIsMenu(false);
      }
    }

    document.addEventListener("pointerdown", handleClickOutside);

    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
    };
  }, []);
  const baseUrl = import.meta.env.BASE_URL;
  const { user, setUser } = useUserStore((state) => state);
  const { setSession } = useSessionStore((state) => state);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const handleSignOut = async () => {
    console.log("1. sign out clicked");

    try {
      await supabase.auth.signOut();

      setUser(null);
      setSession(null);

      console.log("4. signed out");
    } catch (error) {
      console.error("5. signOut exception:", error);
    }
  };

  async function getUser() {
    try {
      const res = await getMe();
      console.log(res);
      return res;
    } catch (error) {
      console.log(error);
    }
  }
  //Getting Notifications
  const { data, isLoading, error } = useQuery({
    queryKey: ["notifications"],
    queryFn: ({ signal }) => getNotifications(1, signal),
    refetchInterval: 60 * 1000,
  });
  //To refetch notifications after update
  const refreshNotifications = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: ["notifications"],
    });
  }, [queryClient]);
  // console.log(data);

  useEffect(() => {
    refreshNotifications();
  }, [notiMenu, mailMenu, refreshNotifications]);
  const threadsNotification = data?.notifications
    ? data?.notifications.filter((item) => item.type === "thread_reply")
    : [];
  const pMessagesNotification = data?.notifications
    ? data?.notifications.filter((item) => item.type === "private_message")
    : [];

  const tNotReadLength = threadsNotification?.filter(
    (item) => !item.is_read,
  ).length;
  const pmNotReadLength = pMessagesNotification?.filter(
    (item) => !item.is_read,
  ).length;

  if (isLoading) console.log("Loading:", isLoading);
  if (error) console.log("Erorr fetching notifications:", error);
  return (
    <div className="flex flex-col">
      <header className="relative h-20 w-full bg-primary">
        <div className="mx-auto max-w-[1280px] px-4 w-full justify-between flex flex-row items-center ">
          <a href="/" className="flex h-20 w-32 items-center sm:w-[clamp(11rem,42vw,28rem)]">
            <img
              className="w-full rounded-md border border-line object-contain"
              src={`${baseUrl}pm.png`}
              alt="Pitron"
            />
          </a>
          {user ? (
            <>
              <ul className="flex h-18 flex-row items-center justify-end md:py-8">
                <li
                  ref={tzurRef}
                  className="group relative hidden border-l border-l-line px-3 text-primary md:flex"
                >
                  <button
                    onClick={() => {
                      setIsMenu(false);
                      setNotiMenu(false);
                      setMailMenu(false);
                      setTzurMenu(!tzurMenu);
                      getUser();
                    }}
                    className="cursor-pointer flex items-center gap-1"
                  >
                    <img className="theme-icon" src={`${baseUrl}add.png`} alt="" />
                    <span>צור</span>
                  </button>

                  <ul
                    className={`${tzurMenu ? "visible opacity-100" : "opacity-0 invisible"}
       absolute right-[-65%] top-[140%] z-50
      w-62 rounded-md border border-line bg-popover
       text-right  shadow-lg
      transition
      
  `}
                  >
                    {/* Triangle */}
                    <div
                      className="
        absolute -top-2 right-1/3 translate-x-1/4
        border-l-8 border-r-8 border-b-8
        border-l-transparent border-r-transparent
        border-b-popover
      "
                    />

                    <li>
                      <a
                        href="#"
                        className="block  p-2 rounded-md text-primary hover:bg-surface-hover"
                      >
                        נושא חדש
                      </a>
                    </li>

                    <li>
                      <a
                        href="#"
                        className="block  rounded-md p-2 text-primary hover:bg-surface-hover"
                      >
                        קובץ להורדה
                      </a>
                    </li>
                    <li>
                      <a
                        className="block  rounded-md p-2 text-primary hover:bg-surface-hover"
                        href="/articles/post"
                      >
                        צור מאמר
                      </a>
                    </li>
                  </ul>
                </li>
                <li
                  ref={notiRef}
                  className="relative hidden items-center justify-center px-2 md:flex"
                >
                  {tNotReadLength !== 0 && (
                    <span className="theme-action  px-1.5 py-0 absolute -top-4 right-1 rounded-full">
                      {tNotReadLength}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setIsMenu(false);
                      setTzurMenu(false);
                      setMailMenu(false);
                      setNotiMenu(!notiMenu);
                    }}
                  >
                    <img className="theme-icon" src={`${baseUrl}notifications.png`} alt="" />
                  </button>

                  <ul
                    className={`${notiMenu ? "visible opacity-100" : "opacity-0 invisible"}
       absolute -left-41 top-[140%] z-50
      w-92 rounded-md border border-line bg-popover
       text-right  shadow-lg
      transition 
      
  `}
                  >
                    {/* Triangle */}
                    <div
                      className="
        absolute -top-2 right-1/2 translate-x-1/2
        border-l-8 border-r-8 border-b-8
        border-l-transparent border-r-transparent
        border-b-popover
      "
                    />

                    <li
                      className="flex justify-between items-center px-4 py-6
                border-b border-b-line
                "
                    >
                      <h3 className="text-primary ">התראות אחרונות</h3>
                      <button
                        onClick={async () => {
                          await markAllNotificationsRead();
                          await refreshNotifications();
                        }}
                        className="text-accent
                  flex justify-center items-center gap-2
                  active:scale-[0.94] transition-transform duration-150"
                      >
                        <img className="theme-icon" src={`${baseUrl}settings_sky.png`} alt="" />
                        סמן הכל כנקרא
                      </button>
                    </li>
                    {threadsNotification?.map((item) => {
                      if (item.type === "thread_reply" && !item.is_read)
                        return (
                          <li key={item.id} className="text-primary">
                            <Link reloadDocument to={`/notification/${item.id}`}>
                              <span className="flex items-center gap-4">
                                <span>{formatDate(item.created_at)}</span>
                                <span className="truncate">
                                  {item.actor_name} הגיב בדיון-{" "}
                                  {item.thread_title}
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                    })}
                    {tNotReadLength === 0 && (
                      <li className="border-b border-b-line px-4 py-6 text-primary text-center ">
                        אין התראות להצגה
                      </li>
                    )}
                    <li className="flex flex-row justify-center items-center text-accent px-4 py-6">
                      <a
                        href="/notification"
                        className=" flex flex-row justify-center items-center rounded-md gap-2 hover:bg-surface-hover"
                      >
                        <img className="theme-icon" src={`${baseUrl}menu_sky.png`} alt="" />
                        צפה בכל ההתראות
                      </a>
                    </li>
                  </ul>
                </li>

                <li
                  ref={mailRef}
                  className="relative hidden items-center justify-center border-l border-l-line px-2 md:flex"
                >
                  {pmNotReadLength !== 0 && (
                    <span className="absolute -top-4 right-1 rounded-full bg-count-badge px-1.5 py-0 text-on-count-badge">
                      {pmNotReadLength}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setIsMenu(false);
                      setNotiMenu(false);
                      setTzurMenu(false);
                      setMailMenu(!mailMenu);
                    }}
                  >
                    <img className="theme-icon" src={`${baseUrl}mail.png`} alt="" />
                  </button>

                  <ul
                    className={`${mailMenu ? "visible opacity-100" : "opacity-0 invisible"}
       absolute -left-40 top-[140%] z-50
      w-92 rounded-md border border-line bg-popover
       text-right  shadow-lg
      transition 
      
  `}
                  >
                    {/* Triangle */}
                    <div
                      className="
        absolute -top-2 right-1/2 translate-x-1/2
        border-l-8 border-r-8 border-b-8
        border-l-transparent border-r-transparent
        border-b-popover
      "
                    />

                    <li
                      className="flex justify-between items-center px-4 py-6
                border-b border-b-line
                "
                    >
                      <h3 className="text-primary font-semibold ">
                        הודעות פרטיות
                      </h3>
                      <a
                        href=""
                        className="theme-action px-2 py-1 rounded-lg
                  flex justify-center items-center gap-2
                  "
                      >
                        צור הודעה פרטית חדשה
                      </a>
                    </li>

                    {pMessagesNotification?.map((item) => {
                      if (item.type === "private_message" && !item.is_read)
                        return (
                          <li key={item.id} className="text-primary">
                            <Link reloadDocument to={`/notification/${item.id}`}>
                              <span className="flex items-center gap-4">
                                <span>{formatDate(item.created_at)}-</span>
                                <span>קיבלת הודעה מ-{item.actor_name}</span>
                              </span>
                            </Link>
                          </li>
                        );
                    })}
                    {pmNotReadLength === 0 && (
                      <li className="border-b border-b-line px-4 py-6 text-primary text-center ">
                        אין הודעות פרטיות להציג
                      </li>
                    )}

                    <li className="flex flex-row justify-center items-center text-accent px-4 py-6">
                      <a
                        href="/inbox"
                        className=" flex flex-row justify-center items-center rounded-md gap-2 hover:bg-surface-hover"
                      >
                        <img className="theme-icon" src={`${baseUrl}menu_sky.png`} alt="" />
                        לך לתיבת ההודעות
                      </a>
                    </li>
                  </ul>
                </li>

                <li
                  ref={menuRef}
                  className="px-2 flex items-center gap-2 text-primary relative"
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && isMenu) {
                      setIsMenu(false);
                      userMenuButtonRef.current?.focus();
                    }
                  }}
                >
                  <div className="hidden md:block">
                    {GetAvatar({
                      name: user.name,
                      image: user.image,
                      size: 32,
                    })}
                  </div>
                  <button
                    ref={userMenuButtonRef}
                    type="button"
                    aria-label={`תפריט משתמש, ${user.name}`}
                    aria-expanded={isMenu}
                    aria-controls="header-user-menu"
                    className="flex min-h-10 min-w-10 cursor-pointer items-center justify-center md:gap-2"
                    onClick={() => {
                      setIsMenu((open) => !open);
                      setMailMenu(false);
                      setNotiMenu(false);
                      setTzurMenu(false);
                    }}
                  >
                    <img
                      className="theme-icon md:hidden"
                      src={`${baseUrl}account.png`}
                      alt=""
                    />
                    <span className="hidden items-center gap-2 md:flex">
                      <span className="truncate">{user.name}</span>
                      <img className="theme-icon" src={`${baseUrl}arrowdown.png`} alt="" />
                    </span>
                  </button>
                  <ul
                    id="header-user-menu"
                    className={`${isMenu ? "visible opacity-100" : "opacity-0 invisible"}
       absolute left-1 top-[140%] z-50
      w-fit rounded-md border border-line bg-popover
       px-3 py-4 text-right  shadow-lg
      transition  flex flex-col items-center justify-center gap-3 whitespace-nowrap
      
  `}
                  >
                    {user ? (
                      <>
                        <div
                          className="
        absolute -top-2 left-4
        border-l-8 border-r-8 border-b-8
        border-l-transparent border-r-transparent
        border-b-popover
      "
                        />
                        <li>
                          <h3
                            dir="ltr"
                            className="text-center border-b border-b-line py-1"
                          >
                            Hello {user?.role} :
                          </h3>
                        </li>
                        <li>
                          <p className=" text-center ">{user?.name}</p>
                        </li>
                        <li>
                          <button
                            type="button"
                            className="cursor-pointer px-2 py-1 rounded bg-success-soft text-success hover:brightness-95"
                            onClick={getUser}
                          >
                            GET session
                          </button>
                        </li>
                        <li className="w-full">
                          <button
                            onClick={handleSignOut}
                            className="w-full cursor-pointer rounded-lg bg-inset py-1 px-2 font-medium text-primary transition hover:bg-surface-hover"
                          >
                            Sign Out
                          </button>
                        </li>
                      </>
                    ) : (
                      <p className="w-30 text-center">NOT SIGN IN</p>
                    )}
                  </ul>
                </li>
              </ul>
            </>
          ) : (
            <div className="flex gap-4 items-center">
              <button
                onClick={() => {
                  navigate("/auth?mode=signup");
                }}
                className="w-fit py-2 font-medium px-4 cursor-pointer rounded-lg text-warning"
              >
                צור חשבון
              </button>
              <button
                onClick={() => {
                  navigate("/auth?mode=login");
                }}
                className="w-fit py-2 font-medium px-4  cursor-pointer rounded-lg theme-action"
              >
                התחבר
              </button>
            </div>
          )}
        </div>
      </header>
      <nav className="flex h-12 w-full justify-center border-y border-line bg-content px-2">
        <div className="flex max-w-[1280px]  p-4 flex-row justify-between w-full items-center">
          <div
            ref={mobileNavRef}
            className="relative"
            onKeyDown={(event) => {
              if (event.key === "Escape" && mobileNavOpen) {
                setMobileNavOpen(false);
                mobileNavButtonRef.current?.focus();
              }
            }}
          >
            <button
              ref={mobileNavButtonRef}
              type="button"
              aria-label="תפריט ניווט"
              aria-expanded={mobileNavOpen}
              aria-controls="header-navigation"
              onClick={() => setMobileNavOpen((open) => !open)}
              className="flex size-10 cursor-pointer items-center justify-center sm:hidden"
            >
              <img className="theme-icon" src={`${baseUrl}menu_sky.png`} alt="" />
            </button>
            <ul
              id="header-navigation"
              className={`${mobileNavOpen ? "flex" : "hidden"} absolute start-0 top-full z-40 mt-1 min-w-40 flex-col rounded-lg border border-line bg-surface-muted py-1 text-lg font-medium text-primary shadow-lg sm:static sm:mt-0 sm:flex sm:min-w-0 sm:flex-row sm:items-center sm:gap-4 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none`}
            >
              {navigationLinks.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    onClick={() => setMobileNavOpen(false)}
                    className="block whitespace-nowrap px-4 py-2 hover:bg-surface-hover sm:p-0 sm:hover:bg-transparent sm:hover:text-accent"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link to="/search" aria-label="חיפוש בפורום" className="md:hidden">
              <img className="theme-icon" src={`${baseUrl}search.png`} alt="" />
            </Link>
            <form
              action="/search"
              method="get"
              role="search"
              className="relative hidden w-full max-w-md md:block"
              onSubmit={(event) => {
                event.preventDefault();
                const query = String(
                  new FormData(event.currentTarget).get("q") ?? "",
                ).trim();
                if (query) {
                  navigate(`/search?${new URLSearchParams({ q: query })}`);
                }
              }}
            >
              <input
                type="search"
                name="q"
                required
                maxLength={120}
                aria-label="חיפוש בפורום"
                placeholder="חיפוש בפורום..."
                dir="rtl"
                className="
      h-8 w-full rounded-full
      border border-field bg-inset
      px-5 pl-12
      text-right text-muted
      focus:border-accent
      placeholder:text-subtle
    "
              />

              <button
                type="submit"
                aria-label="חיפוש"
                className="
      absolute left-4 top-1/2
      -translate-y-1/2
      text-primary
    "
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-4-4" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      </nav>
    </div>
  );
}
