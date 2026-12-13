import UploadImage from "../pages/UploadImage";
import { useRef, useEffect, useState } from "react";
import { useUserStore } from "../stores/userStore";
import { getUserByID } from "../fetchMethods/getUserByID";
import { useQuery } from "@tanstack/react-query";

import { formatDateFull } from "../utils/formatDateFull";
type ProfileHeader = {
  userId: string | undefined;
  isThreads: boolean;
};

export default function ProfileHeader({ userId, isThreads }: ProfileHeader) {
  const [isOpen, setIsOpen] = useState(false);
  const divRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const { user } = useUserStore();

  const { data: userProfile } = useQuery({
    queryKey: ["userProfile", userId],

    queryFn: ({ signal }) => getUserByID(userId!, signal),

    enabled: !!userId,

    staleTime: 300_000,
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (
        divRef.current &&
        !divRef.current.contains(target) &&
        !btnRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="">
      <h1 className="text-2xl py-4 text-primary font-bold">
        {userProfile?.name}
      </h1>
      <div className="flex flex-col gap-4 justify-center">
        {userProfile?.image ? (
          <img
            className="w-22 "
            src={userProfile?.image ?? ""}
            alt={userProfile?.name}
          />
        ) : (
          <p className="text-primary ">No Avatar Image</p>
        )}
        <p className="text-warning">
          הצטרף לפורום - {formatDateFull(userProfile?.created_at ?? "")}
        </p>
        <p className="text-warning">
          מספר הודעות - {userProfile?.replies_count}
        </p>
        <div className="flex gap-3">
          <a
            className={`${isThreads ? "text-accent" : "text-primary"}  `}
            href={`/users/${userId}/threads`}
          >
            כל השירשורים
          </a>
          <a
            className={`${!isThreads ? "text-accent" : "text-primary"}  `}
            href={`/users/${userId}/replies`}
          >
            כל ההודעות
          </a>
          {user?.id === userId && (
            <button
              ref={btnRef}
              className="text-warning"
              onClick={() => setIsOpen((prev) => !prev)}
            >
              Upload Profile Image
            </button>
          )}

          {user?.id !== userId && (
            <a
              className="text-warning mx-2"
              href={`/privatethread/${userId}`}
            >
              הודעה פרטית
            </a>
          )}

          {isOpen && (
            <div
              ref={divRef}
              className="w-72 fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <UploadImage />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
