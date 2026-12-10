// Workday Recruiting REST candidate (GET/POST {base}/candidates).
// Shape from a third-party OpenAPI derived from Workday's docs; not verified
// against a real tenant, so contact fields are typed loosely.
import { WorkdayReference } from '@@core/connections/ats/services/workday/workday.api';

export type WorkdayContactValue =
  | string
  | { value?: string; address?: string; email?: string; number?: string; type?: string; descriptor?: string }
  | Array<string | { value?: string; address?: string; email?: string; number?: string; type?: string; descriptor?: string }>
  | null;

export interface WorkdayAddress {
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  stateProvince?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

export interface WorkdayCandidateOutput {
  id: string;
  descriptor?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  email?: WorkdayContactValue;
  phone?: WorkdayContactValue;
  address?: WorkdayAddress | null;
  source?: WorkdayReference | null;
  tags?: string[];
  jobApplications?: WorkdayReference[];
  isInternal?: boolean | null;
  createdOn?: string | null;
  updatedOn?: string | null;
}

// POST /candidates (required: firstName, lastName, email)
export interface WorkdayCandidateInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: WorkdayAddress;
}
