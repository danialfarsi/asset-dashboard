export type AffiliationType = 'internal' | 'external';

export interface OrganizationalPerson {
  id: number;
  organization: number;
  full_name: string;
  position: string;
  affiliation_type: AffiliationType;
  user_account: number | null;
  department: number | null;
  department_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AvailableAccount {
  id: number;
  full_name: string;
  department_name: string | null;
}

export interface CreatePersonPayload {
  full_name: string;
  position: string;
  affiliation_type: AffiliationType;
  user_account?: number | null;
  department?: number | null;
}

export interface PersonPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
