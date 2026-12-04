"use client";

import React from "react";
import { ArrowUpDown } from "lucide-react";
import type { SortOrderOption } from "@/lib/sort-helpers";

interface SortSelectControlProps {
  value: SortOrderOption;
  onChange: (value: SortOrderOption) => void;
  className?: string;
}

export function SortSelectControl({ value, onChange, className = "" }: SortSelectControlProps) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 shrink-0 ${className}`}
      title="Change record sort order"
    >
      <ArrowUpDown className="w-3.5 h-3.5 text-blue-900 shrink-0" />
      <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">Sort:</span>
      <select
        aria-label="Sort records"
        value={value}
        onChange={(e) => onChange(e.target.value as SortOrderOption)}
        className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
      >
        <option value="name_asc">Name (A → Z)</option>
        <option value="name_desc">Name (Z → A)</option>
        <option value="latest">Latest Updated</option>
      </select>
    </div>
  );
}
