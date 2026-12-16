import { useUserStore } from "../stores/userStore";
import CreateForum from "../components/CreateForum";
import ForumList from "../components/ForumList";
import { getForums } from "../fetchMethods/getForums";
import type { ForumType } from "../types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { CreateForumData } from "../fetchMethods/createForum";

export default function Home() {
  const canManageForums = useUserStore((state) => state.user?.role === "admin");
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [dataU, setDataU] = useState<CreateForumData | undefined>();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["forums", showMenu],
    queryFn: ({ signal }) => getForums(signal),
  });

  const baseUrl = import.meta.env.BASE_URL;
  const forums: ForumType[] | undefined = data;
  if (isLoading) {
    return (
      <div role="status" className="text-warning  mt-12 text-2xl text-center">טוען...</div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="text-danger  mt-12 text-2xl text-center">
        {error.message}
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-[1280px]">
      <div className="flex my-8 text-primary justify-between items-center w-full">
        <h1 className="text-2xl font-semibold">פורומים</h1>
        {canManageForums && (
          <button
            aria-label="הוסף פורום"
            onClick={() => {
              setDataU(undefined);
              setShowMenu((prev) => !prev);
            }}
            className="cursor-pointer"
          >
            <img className="theme-icon" src={`${baseUrl}add.png`} alt="" />
          </button>
        )}
      </div>
      {canManageForums && showMenu && (
        <CreateForum data={dataU} setShowMenu={setShowMenu} />
      )}
      <ForumList
        canManageForums={canManageForums}
        setShowMenu={setShowMenu}
        setDataU={setDataU}
        forums={forums ?? []}
      />
    </section>
  );
}
