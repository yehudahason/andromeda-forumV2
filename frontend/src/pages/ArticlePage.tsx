import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getArticle } from "../fetchMethods/articles";
import ArticleView from "../components/ArticleView";

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();

  const {
    data: article,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ["article", slug],

    queryFn: ({ signal }) => {
      if (!slug) throw new Error("Missing article slug");

      return getArticle(slug, signal);
    },

    enabled: !!slug,

    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  if (!slug) {
    return <p>מאמר לא נמצא</p>;
  }

  if (isPending) {
    return <p className="p-4">טוען מאמר...</p>;
  }

  if (isError) {
    return (
      <div className="p-4">
        <p className="text-red-400">{error.message}</p>

        <Link to="/articles" className="text-sky-400">
          חזרה למאמרים
        </Link>
      </div>
    );
  }

  return <ArticleView article={article} />;
}
