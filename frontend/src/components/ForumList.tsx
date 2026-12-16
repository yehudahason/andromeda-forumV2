import { useUserStore } from "../stores/userStore";
import { formatDate } from "../utils/formatDate";
import { useEffect, useRef, useState } from "react";
import type { ForumType } from "../types";
import type { CreateForumData } from "../fetchMethods/createForum";
import { useQueryClient } from "@tanstack/react-query";
import { deleteForum } from "../fetchMethods/deleteForum";
type ForumListProps = {
  forums: ForumType[];
  setDataU: React.Dispatch<React.SetStateAction<CreateForumData | undefined>>;
  setShowMenu: React.Dispatch<React.SetStateAction<boolean>>;
};

export default function ForumList({
  forums,
  setDataU,
  setShowMenu,
}: ForumListProps) {
  const queryClient = useQueryClient();
  const canEditForum = useUserStore((state) => state.user?.role === "admin");
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteController = useRef<AbortController | null>(null);

  async function handleDeleteForum(id: number) {
    if (!id) return;

    // Abort previous delete request if still running
    deleteController.current?.abort();

    const controller = new AbortController();
    deleteController.current = controller;
    setIsDeleting(true);

    try {
      await deleteForum(id, controller.signal);

      await queryClient.invalidateQueries({
        queryKey: ["forums"],
      });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        console.log("Delete request aborted");
        return;
      }

      console.log(e);
    } finally {
      if (deleteController.current === controller) {
        deleteController.current = null;
        setIsDeleting(false);
      }
    }
  }

  useEffect(() => {
    return () => {
      deleteController.current?.abort();
    };
  }, []);
  const baseUrl = import.meta.env.BASE_URL;
  return (
    <ul className="w-full overflow-hidden rounded-md bg-content text-primary">
      {forums.map((forum) => (
        <li
          key={forum.id}
          dir="rtl"
          className="grid min-h-[120px] relative py-4 gap-4 grid-cols-1 sm:grid-cols-[1fr_100px_1fr] items-center border-b 
           border-line relative cursor-pointer last:border-b-0"
        >
          {canEditForum && (
            <button
              title="ערוך פורום"
              className="absolute pl-2 z-20 pr-8 cursor-pointer top-12 left-2"
              onClick={() => {
                setShowMenu((prev) => !prev);
                setDataU({
                  id: +forum.id,
                  name: forum.name,
                  description: forum.description,
                  sort_order: forum.sort_order,
                });
              }}
            >
              <img className="theme-icon" src={`${baseUrl}edit.png`} alt="" />
            </button>
          )}
          {/* Delete Forum button */}
          <button
            disabled={isDeleting}
            title="מחק פורום"
            onClick={() => {
              const confirmed = confirm(
                "Are you sure you want to delete this forum?",
              );
              if (confirmed) handleDeleteForum(+forum.id);
            }}
            className="absolute top-2 z-20 cursor-pointer pl-2 pr-8 left-3 cursor-pointer"
          >
            <img className="theme-icon w-4 h-4" src={`${baseUrl}delete.png`} alt="" />
          </button>
          {/* Forum */}
          <div className="flex absolute top-2 right-2">{forum.sort_order}</div>
          <div className="flex justify-start min-w-0 items-center gap-5 text-right">
            {/* Menu */}
            <button className="w-4 text-3xl leading-none text-primary">⋮</button>
            {/* Image */}

            {/* Text */}
            <div className="min-w-0">
              <a
                href={`/forum/${forum.id}`}
                className="block flex-1 truncate text-[20px] font-medium text-accent hover:underline"
              >
                {forum.name}
              </a>

              <p className="truncate text-[16px] text-primary">
                {forum.description}
              </p>
            </div>
          </div>

          {/* Messages */}
          <div className="sm:text-center text-right px-8">
            <p className="text-2xl">{forum.messages_count.toLocaleString()}</p>

            <p className="text-sm text-primary">הודעות</p>
          </div>

          {/* Last post */}
          <div className="min-w-0 text-right px-8">
            {forum.last_post_title && (
              <a
                href={`/forum/${forum.id}/${forum.last_post_thread_id}`}
                className="block truncate text-[18px] text-accent hover:underline"
              >
                {forum.last_post_title}
              </a>
            )}
            <div className="flex items-center gap-1">
              {forum.last_post_author && (
                <a
                  href={`/users/${forum.last_post_author_id}/threads`}
                  className="mt-1 text-sm text-primary"
                >
                  על-ידי {forum.last_post_author}
                </a>
              )}
              ,
              {forum.last_post_date && (
                <p className="text-sm mt-1 text-primary">
                  {formatDate(forum.last_post_date)}
                </p>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
