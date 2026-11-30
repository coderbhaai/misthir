import * as React from "react";
import UserRow from "@amitkk/basic/static/UserRow";
import { UserProps, UserRowProps } from "@amitkk/basic/types/user";

export type NetworkLinkedUser = UserProps & {
  nickname?: string;
  relationship?: string;
};

type NetworkUsersListProps = {
  users?: NetworkLinkedUser[] | null;
  emptyText?: string;
};

export function NetworkUsersList({ users, emptyText = "—" }: NetworkUsersListProps) {
  const list = Array.isArray(users) ? users : [];
  if (list.length === 0) { return <span className="text-xs text-slate-400">{emptyText}</span>; }

  return (
    <div className="flex flex-col gap-1.5 py-0.5">
      {list.map((user, index) => (
        <div key={user._id || `user-${index}`} className="flex flex-col gap-0.5" >
          <UserRow row={user as unknown as UserRowProps} />
          {(user.relationship || user.nickname) && (
            <span className="text-[11px] text-slate-500">{[user.relationship, user.nickname].filter(Boolean).join(" • ")}</span>
          )}
        </div>
      ))}
    </div>
  );
}