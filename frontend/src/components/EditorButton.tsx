import { memo } from "react";

export const EditorButton = memo(function EditorButton({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  title?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      onClick={onClick}
      className={`
        flex
        h-[32px]
        min-w-[30px]
        cursor-pointer
        items-center
        justify-center
        rounded-[3px]
        border-0
        px-1
        
        transition
        text-[16px]
        ${
          active
            ? "bg-surface-muted text-primary"
            : "bg-transparent text-muted hover:bg-surface-hover"
        }
      `}
    >
      {children}
    </button>
  );
});
