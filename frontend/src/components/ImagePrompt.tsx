import { useId, useState, type SubmitEvent } from "react";
import ImageUpload from "./ImageUpload";

type ImagePromptProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (url: string) => void;
};

export default function ImagePrompt({
  open,
  onClose,
  onSubmit,
}: ImagePromptProps) {
  return open ? <ImagePromptForm onClose={onClose} onSubmit={onSubmit} /> : null;
}

function ImagePromptForm({
  onClose,
  onSubmit,
}: Pick<ImagePromptProps, "onClose" | "onSubmit">) {
  const urlId = useId();
  const [url, setUrl] = useState("");

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmed = url.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="הוספת תמונה"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-surface-muted p-4"
        dir="rtl"
      >
        <ImageUpload onUploaded={setUrl} />

        <form onSubmit={handleSubmit} className="mt-4 border-t border-field pt-4">
          <label htmlFor={urlId} className="mb-2 block text-sm text-muted">
            קישור לתמונה
          </label>

          <input
            id={urlId}
            type="url"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoFocus
            placeholder="https://example.com/image.jpg"
            className="w-full rounded border border-field bg-inset px-3 py-2 text-primary outline-none focus:border-accent"
          />

          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={!url.trim()}
              className="rounded theme-action px-4 py-2 disabled:opacity-50"
            >
              הוסף
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-surface-muted px-4 py-2 text-primary"
            >
              ביטול
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
