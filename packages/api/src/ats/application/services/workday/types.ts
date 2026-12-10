// Workday Recruiting REST job application (GET {base}/jobApplications).
// Shape from a third-party OpenAPI derived from Workday's docs; not verified.
import { WorkdayReference } from '@@core/connections/ats/services/workday/workday.api';

export interface WorkdayApplicationOutput {
  id: string;
  descriptor?: string | null;
  candidate?: WorkdayReference | null;
  jobRequisition?: WorkdayReference | null;
  // Review | Screen | Interview | Assessment | Offer | Background Check | Ready for Hire | Hired
  currentStage?: string | WorkdayReference | null;
  dispositionReason?: string | WorkdayReference | null;
  isDispositioned?: boolean | null;
  source?: string | WorkdayReference | null;
  appliedOn?: string | null;
  updatedOn?: string | null;
}

// Creating applications is not implemented for Workday.
export type WorkdayApplicationInput = Partial<WorkdayApplicationOutput>;
