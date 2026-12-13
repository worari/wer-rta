"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Input } from "@/presentation/components/ui/input";
import { Search, X, User } from "lucide-react";

export interface PersonnelSearchOption {
  id: string;
  militaryId?: string;
  citizenId?: string;
  rankAbbr?: string;
  firstName?: string;
  lastName?: string;
  normalUnit?: string;
  fieldUnit?: string;
  profilePhotoUrl?: string;
}

interface PersonnelSearchAutocompleteProps<T extends PersonnelSearchOption> {
  personnelList: T[];
  selectedId?: string;
  onSelect: (personnel: T) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}

export function PersonnelSearchAutocomplete<T extends PersonnelSearchOption>({
  personnelList,
  selectedId,
  onSelect,
  onClear,
  placeholder = "พิมพ์ค้นหา ชื่อ, นามสกุล, ยศ, เลขประจำตัวทหาร, หรือสังกัด...",
  className = "",
}: PersonnelSearchAutocompleteProps<T>) {
  const selectedItem = useMemo(
    () => personnelList.find((p) => p.id === selectedId || p.militaryId === selectedId) || null,
    [personnelList, selectedId]
  );

  const formatSelectedLabel = (p: T) =>
    `${p.rankAbbr || ""} ${p.firstName || ""} ${p.lastName || ""}${p.militaryId ? ` (${p.militaryId})` : ""}`.trim();

  const [query, setQuery] = useState<string>(selectedItem ? formatSelectedLabel(selectedItem) : "");
  const [open, setOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync displayed text when selectedId changes externally
  useEffect(() => {
    if (selectedItem) {
      setQuery(formatSelectedLabel(selectedItem));
    } else if (!selectedId) {
      setQuery("");
    }
  }, [selectedId, selectedItem]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // If query matches currently selected label verbatim, show top list so user can switch easily
    if (!q || (selectedItem && q === formatSelectedLabel(selectedItem).toLowerCase())) {
      return personnelList.slice(0, 25);
    }
    return personnelList
      .filter((p) => {
        const hay = [
          p.rankAbbr,
          p.firstName,
          p.lastName,
          p.militaryId,
          p.citizenId,
          p.normalUnit,
          p.fieldUnit,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 25);
  }, [personnelList, query, selectedItem]);

  const handlePick = (p: T) => {
    setQuery(formatSelectedLabel(p));
    setOpen(false);
    setActiveIndex(-1);
    onSelect(p);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative flex items-center">
        <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(e) => {
            if (!open) {
              if (e.key === "ArrowDown") setOpen(true);
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) => Math.max(prev - 1, 0));
            } else if (e.key === "Enter" && activeIndex >= 0 && filtered[activeIndex]) {
              e.preventDefault();
              handlePick(filtered[activeIndex]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className="h-9 pl-8 pr-8 text-xs bg-background"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(true);
              setActiveIndex(-1);
              onClear?.();
            }}
            className="absolute right-2.5 text-muted-foreground hover:text-foreground"
            title="ล้างคำค้นหา"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              ไม่พบรายชื่อกำลังพลที่ตรงกับ &quot;{query}&quot;
            </div>
          ) : (
            filtered.map((p, idx) => {
              const isSelected = p.id === selectedId || p.militaryId === selectedId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handlePick(p);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2.5 ${
                    idx === activeIndex || isSelected
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {p.profilePhotoUrl ? (
                      <img
                        src={p.profilePhotoUrl}
                        alt={p.firstName || "profile"}
                        className="h-7 w-7 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="h-7 w-7 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">
                        {p.rankAbbr} {p.firstName} {p.lastName}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {p.fieldUnit || p.normalUnit || "ไม่ระบุสังกัด"}
                      </div>
                    </div>
                  </div>
                  {p.militaryId && (
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70 shrink-0">
                      {p.militaryId}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
