import { useEffect, useRef, type ReactNode } from "react";
import { useWords } from "../lib/words";
import { Icon } from "./icons";

/** A panel from the bottom on phones and from the side on wide screens. Uses the native dialog, which traps focus and closes on Escape. */
export function Sheet({ title, open, onClose, children, side = false }: { title: ReactNode; open: boolean; onClose: () => void; children: ReactNode; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const words = useWords();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // The click only closes on the backdrop; Escape and the button do the same from the keyboard.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog ref={ref} className={side ? "sheet side" : "sheet"} aria-labelledby="sheet-title" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      {open && (
        <div className="sheet-body">
          <header className="sheet-head">
            <h2 id="sheet-title">{title}</h2>
            <button type="button" className="icon-button" onClick={() => ref.current?.close()} aria-label={words("Close")}>
              <Icon name="close" />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
