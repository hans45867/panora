// Greenhouse Harvest API v3 job (GET https://harvest.greenhouse.io/v3/jobs)
export interface GreenhouseJobOutput {
  id: number;
  name: string | null;
  requisition_id: string | null;
  notes: string | null;
  confidential: boolean | null;
  status: 'open' | 'closed' | 'draft' | string | null;
  created_at: string | null;
  updated_at: string | null;
  opened_at?: string | null;
  closed_at?: string | null;
  is_template?: boolean | null;
  copied_from_id?: number | null;
  department_id?: number | null;
  office_ids?: number[];
  external_department_id?: string | null;
  external_office_ids?: string[];
  custom_fields?: Record<string, { name?: string; type?: string; value: any }>;
}

// Job creation is not implemented for Greenhouse.
export type GreenhouseJobInput = Partial<GreenhouseJobOutput>;
