import { useSearchParams, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserReplies } from "../fetchMethods/getUseReplies";
import { useEffect, useMemo } from "react";
import Pagination from "../components/Paginatiom";
// import { GetAvatar } from "../utils/GetAvatar";

import { formatDate } from "../utils/formatDate";
import { truncateHtml } from "../utils/truncateHtml";
import HtmlContent from "../components/HtmlContent";
import ProfileHeader from "../components/ProfileHeader";
export default function UserReplies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { userId } = useParams<{ userId: string }>();

  // Read page from URL.
  const rawPage = Number(searchParams.get("page") ?? "1");

  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  // const queryClient = useQueryClient();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ["profileThreads", userId, page],
    queryFn: ({ signal }) => getUserReplies(userId ?? "", page, signal),
    enabled: !!userId,
  });

  const replies = useMemo(() => {
    return data?.replies ?? [];
  }, [data]);

  const total = data?.total ?? 0;

  const totalPages = data?.total_pages ?? 1;

  function changePage(newPage: number) {
    if (newPage < 1 || newPage > totalPages) return;

    setSearchParams({ page: String(newPage) });
  }

  useEffect(() => {
    console.log("user replies:", data);
  }, [data]);
  if (isPending) {
    return (
      <div dir="rtl" className="mx-auto max-w-4xl p-6">
        <p className="text-primary">טוען...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div dir="rtl" className="mx-auto max-w-4xl p-6">
        <p className="text-danger mb-6">שגיאה: {error.message}</p>

        <a
          href={`/users/${userId}/replies`}
          className="m-4 rounded theme-action px-4 py-2"
        >
          נסה שוב
        </a>
        <a href={`/`} className="m-4 rounded theme-action px-4 py-2">
          חזור לדף הבית
        </a>
      </div>
    );
  }

  return (
    <>
      <section
        dir="rtl"
        className="gap-4 min-h-[80vh] flex flex-col  mx-auto max-w-7xl sm:px-4 px-1 py-3"
      >
        {totalPages && (
          <div className="flex w-full h-fit items-center justify-between border-b  border-line ">
            <Pagination
              total={total}
              currentPage={page}
              onPageChange={changePage}
            />
          </div>
        )}
        {/* Header */}

        {/* <div>
          <h1
            className="
          text-2xl py-4 text-primary font-bold"
          >
            {user?.name}
          </h1>
          <a className="text-primary m-2" href={`/users/${userId}/threads`}>
            כל השירשורים
          </a>
          <a className="text-accent m-2" href={`/users/${userId}/replies`}>
            כל ההודעות
          </a>
        </div> */}
        <ProfileHeader userId={userId} isThreads={false} />
        <div className="flex w-full  flex-1 bg-content  p-1 sm:p-6 rounded-xl">
          <ul className="flex flex-col w-full gap-3">
            {replies.map((item, index) => {
              return (
                <li
                  key={item.id}
                  className="text-primary w-full border-b
                   border-b-line text-lg sm:p-3 p-1"
                >
                  <span className="flex min-w-0 break-all w-full flex-col sm:flex-row   items-center sm:gap-4 gap-2">
                    <span className="py-0.5 whitespace-nowrap px-2 rounded bg-accent-soft text-primary">
                      {`${index + 1 + (page - 1) * 14}`}
                    </span>
                    <span className="whitespace-nowrap">
                      {formatDate(item.created_at)}
                    </span>
                    <a
                      title="Go to reply"
                      href={`/forum/${item.forum_id}/${item.thread_id}/?tpage=${item.thread_page}#${item.id}`}
                      className="w-full min-w-0"
                    >
                      <HtmlContent html={truncateHtml(item.post, 150)} />
                    </a>
                    <a
                      title="Go to forum"
                      href={`/forum/${item.forum_id}`}
                      className="whitespace-nowrap font-bold"
                    >
                      בפורום- {item.forum_name}
                    </a>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        {totalPages > 1 && (
          <div className="flex h-fit items-center justify-between border-b  border-line ">
            <Pagination
              total={total}
              currentPage={page}
              onPageChange={changePage}
            />
          </div>
        )}
      </section>
    </>
  );
}
