// Workday Recruiting REST job requisition (GET {base}/jobRequisitions).
// Shape from a third-party OpenAPI derived from Workday's docs; not verified.
import { WorkdayReference } from '@@core/connections/ats/services/workday/workday.api';

export interface WorkdayJobOutput {
  id: string;
  descriptor?: string | null;
  requisitionNumber?: string | null;
  title?: string | null;
  // Open | Filled | Frozen | Closed | Draft (may also come back as a reference)
  status?: string | WorkdayReference | null;
  jobDescription?: string | null;
  qualifications?: string | null;
  jobProfile?: WorkdayReference | null;
  supervisoryOrganization?: WorkdayReference | null;
  hiringManager?: WorkdayReference | null;
  recruiter?: WorkdayReference | null;
  location?: WorkdayReference | null;
  timeType?: string | WorkdayReference | null;
  workerType?: string | WorkdayReference | null;
  numberOfOpenings?: number | null;
  createdOn?: string | null;
  updatedOn?: string | null;
}

// Creating jobs is not implemented for Workday.
export type WorkdayJobInput = Partial<WorkdayJobOutput>;
