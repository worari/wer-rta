import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  evaluatePasswordStrength,
  clampStepperValue,
} from "@/presentation/lib/ux-helpers";
import { executeWithUndo } from "@/presentation/lib/undo-toast";

vi.mock("sonner", () => {
  const toastFn: any = vi.fn();
  toastFn.success = vi.fn();
  toastFn.error = vi.fn();
  toastFn.info = vi.fn();
  return { toast: toastFn };
});

describe("UX Micro-Interactions Logic", () => {
  describe("evaluatePasswordStrength", () => {
    it("returns level 0 for empty password", () => {
      const res = evaluatePasswordStrength("");
      expect(res.score).toBe(0);
      expect(res.level).toBe(0);
      expect(res.isValid).toBe(false);
    });

    it("returns weak level for simple lowercase short password", () => {
      const res = evaluatePasswordStrength("abc");
      expect(res.level).toBe(1);
      expect(res.score).toBe(20);
      expect(res.isValid).toBe(false);
    });

    it("returns medium level for alphanumeric 8+ chars without upper/special", () => {
      const res = evaluatePasswordStrength("army1234");
      expect(res.level).toBe(2);
      expect(res.score).toBe(60);
      expect(res.isValid).toBe(false);
    });

    it("returns strong level when 4 of 5 criteria are met", () => {
      const res = evaluatePasswordStrength("Army1234");
      expect(res.level).toBe(3);
      expect(res.score).toBe(80);
      expect(res.isValid).toBe(false);
    });

    it("returns valid very-strong level when all 5 criteria are met", () => {
      const res = evaluatePasswordStrength("Rta@2569!");
      expect(res.level).toBe(4);
      expect(res.score).toBe(100);
      expect(res.isValid).toBe(true);
      expect(res.criteria.every((c) => c.met)).toBe(true);
    });
  });

  describe("clampStepperValue", () => {
    it("clamps values within min and max", () => {
      expect(clampStepperValue(-5, 0, 50)).toBe(0);
      expect(clampStepperValue(99, 0, 50)).toBe(50);
      expect(clampStepperValue(12, 0, 50)).toBe(12);
    });

    it("handles non-finite inputs safely", () => {
      expect(clampStepperValue(Number.NaN, 1, 10)).toBe(1);
      expect(clampStepperValue(Number.POSITIVE_INFINITY, 1, 10)).toBe(1);
    });

    it("preserves decimal precision for fractional steps", () => {
      expect(clampStepperValue(1.5000000001, 0, 10, 0.5)).toBe(1.5);
    });
  });

  describe("executeWithUndo", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("applies optimistic update immediately and commits after durationMs", async () => {
      const onOptimistic = vi.fn();
      const onUndo = vi.fn();
      const onCommit = vi.fn().mockResolvedValue(undefined);

      executeWithUndo({
        message: "ลบรายการแล้ว",
        durationMs: 4000,
        onOptimistic,
        onUndo,
        onCommit,
      });

      expect(onOptimistic).toHaveBeenCalledTimes(1);
      expect(onCommit).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(4000);
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onUndo).not.toHaveBeenCalled();
    });

    it("cancels commit and invokes onUndo when cancelled within window", async () => {
      const onOptimistic = vi.fn();
      const onUndo = vi.fn();
      const onCommit = vi.fn().mockResolvedValue(undefined);

      const handle = executeWithUndo({
        message: "ลบรายการแล้ว",
        durationMs: 4000,
        onOptimistic,
        onUndo,
        onCommit,
      });

      await vi.advanceTimersByTimeAsync(1500);
      handle.cancel();

      expect(onUndo).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(5000);
      expect(onCommit).not.toHaveBeenCalled();
    });

    it("rolls back via onUndo if onCommit rejects", async () => {
      const onOptimistic = vi.fn();
      const onUndo = vi.fn();
      const onCommit = vi.fn().mockRejectedValue(new Error("Network error"));
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      executeWithUndo({
        message: "อัปเดตสถานะแล้ว",
        durationMs: 2000,
        onOptimistic,
        onUndo,
        onCommit,
      });

      await vi.advanceTimersByTimeAsync(2000);
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onUndo).toHaveBeenCalledTimes(1);
      errSpy.mockRestore();
    });
  });
});
