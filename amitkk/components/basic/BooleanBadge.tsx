import React from "react";

export interface BooleanBadgeProps {
  value?: boolean | null;
  className?: string;
}

export function BooleanBadge({ value, className = "" }: BooleanBadgeProps) {
  const isTrue = Boolean(value);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        isTrue
          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
          : "bg-red-100 text-red-600 ring-red-500/20"
      } ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isTrue ? "bg-emerald-500" : "bg-red-400"
        }`}
        aria-hidden="true"
      />
      {isTrue ? "Yes" : "No"}
    </span>
  );
}