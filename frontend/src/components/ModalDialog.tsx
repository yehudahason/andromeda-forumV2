import { useLayoutEffect, useRef, type ReactNode } from "react";

type ModalDialogProps = {
  label: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
  closeOnBackdrop?: boolean;
};

export default function ModalDialog({
  label,
  onClose,
  className,
  children,
  closeOnBackdrop = false,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto text-primary backdrop:bg-overlay ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (!closeOnBackdrop || event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom
        ) {
          onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}
