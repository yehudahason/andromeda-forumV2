import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { openNotification } from "../fetchMethods/privateMessagesEndpoints/notificationFuncs";
import getToken from "../lib/getToken";

export default function OpenNotification() {
  const { notificationID = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const validID = /^[1-9]\d*$/.test(notificationID);
  const { data, isError } = useQuery({
    queryKey: ["openNotification", notificationID],
    queryFn: async ({ signal }) => {
      if (!(await getToken())) return null;
      return openNotification(notificationID, signal);
    },
    enabled: validID,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!data) return;

    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    void navigate(data.path, { replace: true });
  }, [data, navigate, queryClient]);

  if (data === null) {
    return <Navigate to={`/auth?mode=login&notification=${notificationID}`} replace />;
  }

  if (!validID || isError) {
    return (
      <div dir="rtl" className="mt-12 text-center text-primary">
        <p role="alert">לא ניתן לפתוח את ההתראה.</p>
        <Link className="underline" to="/notification/">
          חזרה להתראות
        </Link>
      </div>
    );
  }

  return <p role="status" className="mt-12 text-center text-primary">פותח התראה...</p>;
}
