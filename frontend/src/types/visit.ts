import type { VisitItem } from "./visit-item";

export interface Visit {
  public_id: string;
  place: number;
  visited_at: string;
  environment_rating: number | null;
  service_rating: number | null;
  overall_rating: number | null;
  would_return: boolean | null;
  general_notes?: string;
  photo?: string;
  items?: VisitItem[];
  created_at: string;
  updated_at: string;
}
