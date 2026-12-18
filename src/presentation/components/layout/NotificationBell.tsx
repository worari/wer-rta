"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  AlertTriangle,
  Info,
  ChevronRight,
  ExternalLink,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import { SwipeActionItem } from "../ui/swipe-action-item";
import { executeWithUndo } from "../../lib/undo-toast";
import { toast } from "sonner";

export interface SystemNotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  metadata: string | null;
  createdAt: string;
}

function timeAgoThai(dateString: string): string {
  try {
    const diff = (Date.now() - new Date(dateString).getTime()) / 1000;
    if (diff < 60) return "เมื่อสักครู่";
    if (diff < 3600) return `เมื่อ ${Math.floor(diff / 60)} นาทีที่แล้ว`;
    if (diff < 86400) return `เมื่อ ${Math.floor(diff / 3600)} ชม. ที่แล้ว`;
    return new Date(dateString).toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<SystemNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [badgeBumping, setBadgeBumping] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevCountRef = useRef<number>(0);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (unreadCount !== prevCountRef.current) {
      setBadgeBumping(true);
      const t = window.setTimeout(() => setBadgeBumping(false), 380);
      return () => window.clearTimeout(t);
    }
  }, [unreadCount]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
    };
  }, []);

  // Play subtle chime when new unread notification arrives
  const playAlertSound = () => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtxCtor = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxCtor) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtxCtor();
      }
      const audioCtx = audioCtxRef.current;
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch {
      // AudioContext unavailable or blocked by user gesture policy
    }
  };

  const fetchNotifications = async (quiet = false, signal?: AbortSignal) => {
    if (!quiet) setLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=25", { signal });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          const newUnread = json.unreadCount || 0;
          if (newUnread > prevCountRef.current && prevCountRef.current !== 0) {
            playAlertSound();
          }
          prevCountRef.current = newUnread;
          setNotifications(json.data || []);
          setUnreadCount(newUnread);
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn("Error fetching notifications:", err);
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  // Poll notifications periodically
  useEffect(() => {
    const controller = new AbortController();
    fetchNotifications(true, controller.signal);
    const interval = setInterval(() => {
      fetchNotifications(true, controller.signal);
    }, 20000); // every 20 seconds

    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  // Close panel on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleMarkAsRead = async (id: string, link?: string | null) => {
    const prevList = notifications;
    const prevUnread = unreadCount;
    const target = prevList.find((item) => item.id === id);

    // Optimistic UI update immediately
    if (target && !target.isRead) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      prevCountRef.current = Math.max(0, prevCountRef.current - 1);
    }

    if (link) {
      setOpen(false);
      router.push(link);
    }

    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      // Rollback on failure
      setNotifications(prevList);
      setUnreadCount(prevUnread);
      prevCountRef.current = prevUnread;
      toast.error("ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้");
    }
  };

  const handleMarkAllAsRead = () => {
    const prevList = notifications;
    const prevUnread = unreadCount;
    if (prevUnread === 0) return;

    executeWithUndo({
      message: `ทำเครื่องหมายอ่านแล้วทั้งหมด (${prevUnread} รายการ)`,
      undoLabel: "ย้อนกลับ",
      onOptimistic: () => {
        setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
        setUnreadCount(0);
        prevCountRef.current = 0;
      },
      onUndo: () => {
        setNotifications(prevList);
        setUnreadCount(prevUnread);
        prevCountRef.current = prevUnread;
      },
      onCommit: async () => {
        const res = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ all: true }),
        });
        if (!res.ok) throw new Error("Failed to mark all as read");
      },
    });
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          setOpen(!open);
          if (!open) fetchNotifications(true);
        }}
        className="relative h-9 w-9 rounded-full text-white/90 hover:text-white hover:bg-white/15 transition-colors"
        aria-label="การแจ้งเตือน"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-[#154c79] ${
              badgeBumping ? "animate-badge-bump" : ""
            }`}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {/* Notifications Popover Dropdown */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 text-slate-900 z-50 overflow-hidden flex flex-col max-h-[520px] animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/90">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-teal-50 text-[#0f4c5c] border border-teal-200/70">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  การแจ้งเตือนเหตุการณ์
                </span>
                {unreadCount > 0 && (
                  <Badge
                    variant="destructive"
                    bumpKey={unreadCount}
                    className="ml-2 text-[10px] py-0 px-1.5 h-4 bg-rose-600 text-white border-0"
                  >
                    ใหม่ {unreadCount}
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#0f4c5c]" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="flex items-center gap-1 text-[11px] font-medium text-[#0f4c5c] hover:text-[#1e3a8a] hover:underline px-1.5 py-0.5"
                >
                  <CheckCheck className="h-3 w-3" />
                  อ่านทั้งหมด
                </button>
              )}
            </div>
          </div>

          {/* List Content */}
          <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading && notifications.length === 0 ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <Skeleton className="h-8 w-8 shrink-0" rounded="lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-2.5 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 px-4 text-center text-muted-foreground flex flex-col items-center justify-center">
                <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-2">
                  <Bell className="h-5 w-5 text-slate-400 opacity-60" />
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">ยังไม่มีการแจ้งเตือนใหม่</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  เมื่อมีการบันทึกรายงานการสูญเสียกำลังพล ระบบจะแจ้งเตือนที่นี่ทันที
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isLoss = item.type === "LOSS_INCIDENT";

                return (
                  <SwipeActionItem
                    key={item.id}
                    className="rounded-none"
                    rightActions={
                      !item.isRead
                        ? [
                            {
                              id: "mark-read",
                              label: "อ่านแล้ว",
                              icon: <CheckCheck className="h-4 w-4" />,
                              tone: "success",
                              onClick: () => handleMarkAsRead(item.id),
                            },
                          ]
                        : []
                    }
                  >
                  <div
                    onClick={() => handleMarkAsRead(item.id, item.link)}
                    className={`p-3.5 transition-colors cursor-pointer flex gap-3 text-left group ${
                      !item.isRead
                        ? "bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-100/50 dark:hover:bg-amber-900/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    {/* Status Icon */}
                    <div className="shrink-0 pt-0.5">
                      {isLoss ? (
                        <div className="h-8 w-8 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-xs">
                          <AlertTriangle className="h-4 w-4" />
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
                          <Info className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-1">
                        <p
                          className={`text-xs font-semibold truncate ${
                            !item.isRead
                              ? "text-slate-900 dark:text-slate-100"
                              : "text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span className="shrink-0 h-2 w-2 rounded-full bg-rose-500 mt-1" />
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {timeAgoThai(item.createdAt)}
                        </span>
                        <span className="text-[10px] text-[#0f4c5c] font-semibold group-hover:underline flex items-center gap-0.5">
                          ดูรายละเอียด <ChevronRight className="h-3 w-3 inline" />
                        </span>
                      </div>
                    </div>
                  </div>
                  </SwipeActionItem>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-2 border-t border-slate-100 bg-slate-50/80 text-center">
            <Link
              href="/loss-reports"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4c5c] hover:text-[#1e3a8a] transition py-1"
            >
              <span>ดูบันทึกรายงานการสูญเสียทั้งหมด (กพ.๓ - กพ.๔)</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
