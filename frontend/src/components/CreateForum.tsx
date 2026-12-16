import ModalDialog from "./ModalDialog";
import { useState } from "react";
import { createForum, type CreateForumData } from "../fetchMethods/createForum";
import { updateForum } from "../fetchMethods/updateForum";

type CreateForumProps = {
  setShowMenu: (value: boolean) => void;
  data?: CreateForumData;
};
export default function CreateForum({ setShowMenu, data }: CreateForumProps) {
  const [name, setName] = useState(data?.name ?? "");
  const id = data?.id ?? 1;
  const [description, setDescription] = useState(data?.description ?? "");
  const [sortOrder, setSortOrder] = useState(data?.sort_order ?? 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const baseUrl = import.meta.env.BASE_URL;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    try {
      setLoading(true);
      let forum;
      if (!data) {
        forum = await createForum({
          name,
          description,
          sort_order: sortOrder,
        });
        console.log("Created:", forum);
      } else {
        forum = await updateForum({
          id,
          name,
          description,
          sort_order: sortOrder,
        });
        console.log("Updated:", forum);
      }

      setName("");
      setDescription("");
      setSortOrder(1);
      setShowMenu(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "לא ניתן לשמור את הפורום.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalDialog
      label={data ? "עריכת פורום" : "יצירת פורום"}
      onClose={() => setShowMenu(false)}
      className="max-w-xl rounded-xl border border-line bg-popover p-4 shadow-xl"
    >
      <form onSubmit={handleSubmit} dir="rtl" className="flex flex-col gap-2">
        <button
          type="button"
          aria-label="סגירה"
          className="absolute top-2 left-2 grid size-8 cursor-pointer place-items-center rounded-md"
          onClick={() => setShowMenu(false)}
        >
          <img
            className="theme-icon"
            src={`${baseUrl}close2.png`}
            alt=""
          />
        </button>

        <label className="text-primary" htmlFor="name">
          שם הפורום
        </label>
        <input
          id="name"
          data-initial-focus
          type="text"
          placeholder="שם הפורום"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="rounded border border-field bg-inset p-3 text-primary focus:border-accent"
        />

        <label className="text-primary" htmlFor="description">
          תיאור הפורום
        </label>
        <textarea
          id="description"
          placeholder="תיאור"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded border border-field bg-inset p-3 text-primary focus:border-accent"
        />
        <label className="text-primary" htmlFor="index">
          מספר הדירוג
        </label>
        <input
          id="index"
          type="number"
          min="1"
          value={sortOrder}
          onChange={(e) => setSortOrder(Number(e.target.value))}
          className="rounded border border-field bg-inset p-3 text-primary focus:border-accent"
        />

        {error && <p role="alert" className="text-danger">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="rounded theme-action p-3 font-bold disabled:opacity-50"
        >
          {data
            ? loading
              ? "מעדכן.."
              : "עדכן פורום"
            : loading
              ? "יוצר.."
              : "צור פורום"}
        </button>
      </form>
    </ModalDialog>
  );
}
