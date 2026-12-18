import { toast } from "sonner";

export interface UndoActionOptions {
  /** Message shown in the toast right after the optimistic update */
  message: string;
  /** Optional description below the toast title */
  description?: string;
  /** Undo button text (default: "ย้อนกลับ") */
  undoLabel?: string;
  /** Milliseconds to wait before committing `onCommit` (default: 4500ms) */
  durationMs?: number;
  /** Called immediately to update UI optimistically */
  onOptimistic: () => void;
  /** Called if the user clicks Undo OR if `onCommit` fails */
  onUndo: () => void;
  /** Called after `durationMs` if user did NOT click Undo */
  onCommit: () => Promise<void>;
  /** Optional message shown if Undo is clicked */
  undoneMessage?: string;
  /** Optional message shown if `onCommit` throws */
  errorMessage?: string;
}

/**
 * Runs an optimistic UI change with an Undo toast window.
 * If the user clicks "ย้อนกลับ" within `durationMs`, the commit is cancelled
 * and `onUndo` immediately restores the previous state.
 */
export function executeWithUndo({
  message,
  description,
  undoLabel = "ย้อนกลับ",
  durationMs = 4500,
  onOptimistic,
  onUndo,
  onCommit,
  undoneMessage = "ย้อนกลับการดำเนินการเรียบร้อยแล้ว",
  errorMessage = "ไม่สามารถบันทึกการเปลี่ยนแปลงได้ ระบบคืนค่าเดิมให้แล้ว",
}: UndoActionOptions): { cancel: () => void } {
  let undone = false;
  let committed = false;

  // 1. Apply optimistic UI state right away
  onOptimistic();

  const timer = setTimeout(async () => {
    if (undone || committed) return;
    committed = true;
    try {
      await onCommit();
    } catch (err) {
      console.error("[UndoToast] Commit failed:", err);
      onUndo();
      toast.error(errorMessage);
    }
  }, durationMs);

  const cancel = () => {
    if (undone || committed) return;
    undone = true;
    clearTimeout(timer);
    onUndo();
    toast.info(undoneMessage, { duration: 2200 });
  };

  toast(message, {
    description,
    duration: durationMs,
    action: {
      label: undoLabel,
      onClick: cancel,
    },
  });

  return { cancel };
}

