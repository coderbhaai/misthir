import { MediaProps } from "@amitkk/basic/types/media";
import { UserProps } from "@amitkk/basic/types/user";

export type NetworkLinkedUser = UserProps & {
  nickname?: string;
  relationship?: string;
};

export interface SingleNetworkProps {
  _id: string;
  user_id?: string | UserProps;
  name: string;
  email?: string;
  phone: string;
  status: boolean;
  displayOrder?: number;
  createdAt: Date;
  updatedAt: Date;
  occasions?: NetworkOccasionItem[];
  users?: NetworkLinkedUser[];
}

export interface SingleOccasionProps {
  _id: string;
  name: string;
  slug: string;
  defaultRecurring: boolean;
  media_id: string | MediaProps;
  displayOrder: number | null;
  status: boolean;
  content?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type NetworkOccasionItem = {
  _id?: string;
  date?: string | Date;
  content?: string;
  occasion_id?: string | SingleOccasionProps;
};