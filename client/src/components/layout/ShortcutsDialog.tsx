import { useEffect, useState } from "react";
import { Keyboard } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const shortcuts = [
  { keys: ["Ctrl / Cmd", "K"], description: "Open campus search and navigation" },
  { keys: ["?"], description: "Show keyboard shortcuts" },
  { keys: ["Esc"], description: "Close open dialog or menu" },
  { keys: ["Tab"], description: "Move forward through controls" },
  { keys: ["Shift", "Tab"], description: "Move backward through controls" },
];

export default function ShortcutsDialog({
  open: controlledOpen,
  onOpenChange: controlledOnChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnChange ?? setInternalOpen;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "?") return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable ||
        target.closest("input, textarea, select, [role='textbox'], [role='combobox'], [role='searchbox'], [role='dialog']"))) return;
      event.preventDefault();
      setOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard aria-hidden="true" className="size-5 text-brand" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>Navigate UNiSO without leaving the keyboard.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-border text-sm">
          {shortcuts.map(({ keys, description }) => (
            <li key={description} className="flex items-center justify-between gap-4 py-3">
              <span className="text-muted-foreground">{description}</span>
              <span className="flex shrink-0 items-center gap-1">
                {keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs font-medium text-foreground"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
