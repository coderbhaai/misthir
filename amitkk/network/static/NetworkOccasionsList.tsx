import * as React from "react";
import { NetworkOccasionItem } from "../types";

type NetworkOccasionsListProps = {
  occasions?: NetworkOccasionItem[];
  emptyText?: string;
};

function formatOccasionDate(value?: string | Date): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function NetworkOccasionsList({
  occasions,
  emptyText = "—",
}: NetworkOccasionsListProps) {
  const list = Array.isArray(occasions) ? occasions : [];

  if (list.length === 0) {
    return <span className="text-xs text-slate-400">{emptyText}</span>;
  }

  return (
    <div className="flex flex-col gap-1.5 py-0.5">
      {list.map((item, index) => {
        const occasionName =
          typeof item.occasion_id === "object" && item.occasion_id?.name
            ? item.occasion_id.name
            : "Occasion";
        const formattedDate = formatOccasionDate(item.date);

        return (
          <div
            key={item._id || `${occasionName}-${index}`}
            className="flex flex-wrap items-center gap-1.5 text-xs"
          >
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-800 ring-1 ring-inset ring-slate-500/15">
              {occasionName}
            </span>
            {formattedDate && (
              <span className="text-slate-600">{formattedDate}</span>
            )}
            {item.content && (
              <span
                className="max-w-[180px] truncate text-slate-400"
                title={item.content}
              >
                • {item.content}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}