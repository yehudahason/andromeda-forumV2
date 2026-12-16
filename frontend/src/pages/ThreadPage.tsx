import { useSearchParams, useParams, Link } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import Replies from "../components/Replies";
import { getReplies } from "../fetchMethods/fetchReplies";
import { getThreadByID } from "../fetchMethods/getThreadByID";
import type { ReplyType } from "../types";
import type { ThreadDetails } from "../types";
import { useQuery } from "@tanstack/react-query";

export default function ThreadPage() {
  const { f, t } = useParams();
  const [searchParams] = useSearchParams();
  const tpage = searchParams.get("tpage");
  const location = useLocation();
  //Replies
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["replies", f, t, tpage],
    queryFn: ({ signal }) => getReplies(t ?? 1, Number(tpage ?? "1"), signal),
  });

  //Thread info
  const {
    data: data2,
    isLoading: isLoading2,
    isError: isError2,
    error: error2,
  } = useQuery({
    queryKey: ["getThread", f, t],
    queryFn: ({ signal }) => getTID(signal),
  });

  async function getTID(signal: AbortSignal) {
    if (!t) return;
    if (!f) return;
    return getThreadByID(+t, +f, signal);
  }

  useEffect(() => {
    if (!data || !location.hash) return;

    const id = decodeURIComponent(location.hash.slice(1));

    let attempts = 0;
    let timeout: ReturnType<typeof setTimeout>;

    const scroll = () => {
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({
          behavior: "instant",
          block: "center",
        });
        return;
      }

      if (attempts < 10) {
        attempts++;
        timeout = setTimeout(scroll, 50);
      }
    };

    scroll();

    return () => clearTimeout(timeout);
  }, [data, location.hash]);
  const replies: ReplyType[] | undefined = data?.replies;
  const total: number | undefined = data?.total;
  const tdetails: ThreadDetails | undefined = data2;
  useEffect(() => {
    console.log(data);
  }, [data]);
  if (isLoading || isLoading2) {
    return (
      <div role="status" className="text-warning  mt-12 text-2xl text-center">טוען...</div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="text-danger  mt-12 text-2xl text-center">
        {error?.message}
      </div>
    );
  }
  if (isError2) {
    return (
      <div role="alert" className="text-danger  mt-12 text-2xl text-center">
        {error2?.message}
      </div>
    );
  }
  return (
    <section className="mx-auto max-w-[1280px]">
      <nav aria-label="נתיב ניווט" className="mt-8 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="text-accent hover:underline">
              דף הבית
            </Link>
          </li>
          {tdetails && (
            <li className="flex min-w-0 items-baseline gap-2">
              <span aria-hidden="true">/</span>
              <Link
                to={`/forum/${tdetails.forum_id}`}
                className="wrap-anywhere text-accent hover:underline"
              >
                {tdetails.forum_name}
              </Link>
            </li>
          )}
        </ol>
      </nav>
      <div className="mb-8 mt-3 flex w-full items-center justify-between text-primary">
        <div>
          <h1 className="text-2xl font-semibold wrap-anywhere">{tdetails?.title}</h1>
        </div>
        <div className="flex gap-5 items-center">
          <Link
            className="theme-action py-2 px-4 rounded-lg"
            to={`/post/${f}/${t}`}
          >
            שלח תגובה
          </Link>
        </div>
      </div>
      <Replies
        tid={t ?? "9"}
        forum={f ?? ""}
        replies={replies ?? []}
        current={tpage ?? "1"}
        total={total ?? 0}
        tdetails={tdetails ?? null}
      />
      <div className="flex my-8 text-primary justify-between items-center w-full">
        <Link
          className="theme-action py-2 px-4 rounded-lg"
          to={`/post/${f}/${t}`}
        >
          שלח תגובה
        </Link>
      </div>
    </section>
  );
}
