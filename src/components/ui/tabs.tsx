"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-[6px] bg-[#EBEBEB] p-1",
        className
      )}
    >
      {options.map((tab, index) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(event) => {
              const next = event.key === "ArrowRight" ? (index + 1) % options.length
                : event.key === "ArrowLeft" ? (index + options.length - 1) % options.length
                : event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : -1;
              if (next < 0) return;
              event.preventDefault();
              onChange(options[next].id);
              const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              buttons?.[next]?.focus();
            }}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] px-3 py-1 text-[14px] font-medium transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.4,0,0.2,1)] cursor-pointer vibe-focus",
              active
                ? "bg-[#FFFFFF] text-[#171717] shadow-[0_1px_2px_0_rgba(0,0,0,0.06)]"
                : "text-[#4D4D4D] hover:text-[#171717]"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={cn(
                  "font-mono text-[12px] tabular-nums",
                  active ? "text-[#171717]" : "text-[#4D4D4D]"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
