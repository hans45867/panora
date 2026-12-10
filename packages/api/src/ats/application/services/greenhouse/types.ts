// Greenhouse Harvest API v3 application (GET https://harvest.greenhouse.io/v3/applications)
export interface GreenhouseApplicationOutput {
  id: number;
  candidate_id: number;
  job_id: number | null;
  prospective_job_ids?: number[];
  // rejected | hired | converted | in_process
  status: string | null;
  prospect?: boolean | null;
  created_at: string | null;
  updated_at: string | null;
  rejected_at: string | null;
  last_activity_at?: string | null;
  stage_id?: number | null;
  stage_name?: string | null;
  job_interview_stage_id?: number | null;
  source_id?: number | null;
  referrer_id?: number | null;
  recruiter_id?: number | null;
  coordinator_id?: number | null;
  job_post_id?: number | null;
  rejection_reason_id?: number | null;
  custom_fields?: Record<string, { name?: string; type?: string; value: any }>;
}

// Creating applications is not implemented for Greenhouse.
export type GreenhouseApplicationInput = Partial<GreenhouseApplicationOutput>;
