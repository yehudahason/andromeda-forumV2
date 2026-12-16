import { useRef, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import type { Notification } from "../fetchMethods/privateMessagesEndpoints/notificationFuncs";
import { formatDate } from "../utils/formatDate";

type HeaderNotificationMenuProps = {
  kind: Notification["type"];
  items: Notification[];
  open: boolean;
  isLoading: boolean;
  hasError: boolean;
  containerRef: Ref<HTMLLIElement>;
  onToggle: () => void;
  onClose: () => void;
  action?: ReactNode;
};

export default function HeaderNotificationMenu({
  kind,
  items,
  open,
  isLoading,
  hasError,
  containerRef,
  onToggle,
  onClose,
  action,
}: HeaderNotificationMenuProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isReply = kind === "thread_reply";
  const title = isReply ? "תגובות בדיונים" : "הודעות פרטיות";
  const icon = `${import.meta.env.BASE_URL}${isReply ? "notifications.png" : "mail.png"}`;
  const panelID = `header-notifications-${kind}`;

  return (
    <li
      ref={containerRef}
      className="flex items-center md:relative md:px-1"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          onClose();
          buttonRef.current?.focus();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={items.length ? `${title}, ${items.length} שלא נקראו` : title}
        aria-expanded={open}
        aria-controls={open ? panelID : undefined}
        onClick={onToggle}
        className={`relative grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent ${open ? "bg-surface-muted" : ""}`}
      >
        <img className="theme-icon size-5 object-contain" src={icon} alt="" />
        {items.length > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-1 end-0 min-w-5 rounded-full px-1 text-center text-xs leading-5 font-bold tabular-nums ${isReply ? "bg-action text-on-action" : "bg-count-badge text-on-count-badge"}`}
          >
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <section
          id={panelID}
          aria-labelledby={`${panelID}-title`}
          dir="rtl"
          className="absolute inset-x-4 top-full z-50 flex max-h-[min(26rem,70vh)] flex-col overflow-hidden rounded-xl border border-line bg-popover text-right shadow-xl md:start-auto md:end-0 md:top-[calc(100%+0.5rem)] md:w-88"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 id={`${panelID}-title`} className="font-bold text-primary">{title}</h2>
            {action}
          </div>

          {items.length > 0 ? (
            <ul className="min-h-0 divide-y divide-line overflow-y-auto overscroll-contain bg-inset">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    reloadDocument
                    to={`/notification/${item.id}`}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className={`grid size-9 place-items-center rounded-lg ${isReply ? "bg-accent-soft" : "bg-warning-soft"}`}>
                      <img className="theme-icon size-4 object-contain" src={icon} alt="" />
                    </span>
                    <span className="min-w-0">
                      <bdi className="block text-right text-sm font-semibold wrap-anywhere text-primary">
                        {item.actor_name || "משתמש לא זמין"}
                      </bdi>
                      {isReply && item.thread_title && (
                        <bdi className="mt-0.5 block text-right text-sm wrap-anywhere text-muted">
                          {item.thread_title}
                        </bdi>
                      )}
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <time dateTime={item.created_at} dir="ltr" className="text-xs whitespace-nowrap text-subtle">
                        {formatDate(item.created_at)}
                      </time>
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-action" />
                      <span className="sr-only">לא נקראה</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p role={hasError ? "alert" : "status"} className="px-4 py-8 text-center text-sm text-subtle">
              {isLoading
                ? "טוען התראות..."
                : hasError
                  ? "לא ניתן לטעון את ההתראות."
                  : isReply
                    ? "אין תגובות שלא נקראו."
                    : "אין הודעות פרטיות שלא נקראו."}
            </p>
          )}

          <Link
            to={isReply ? "/notification" : "/inbox"}
            onClick={onClose}
            className="border-t border-line px-4 py-3 text-center text-sm font-semibold text-accent hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            {isReply ? "לכל ההתראות" : "לתיבת ההודעות"}
          </Link>
        </section>
      )}
    </li>
  );
}
