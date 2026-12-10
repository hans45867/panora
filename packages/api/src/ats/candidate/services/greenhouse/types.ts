// Greenhouse Harvest API v3 candidate (GET/POST https://harvest.greenhouse.io/v3/candidates)
export type GreenhouseTypedValue = { value: string; type?: string | null };

export interface GreenhouseCandidateOutput {
  id: number;
  first_name: string | null;
  last_name: string | null;
  preferred_name?: string | null;
  company: string | null;
  title: string | null;
  created_at: string | null;
  updated_at: string | null;
  last_activity_at: string | null;
  private: boolean | null;
  can_email?: boolean | null;
  time_zone?: string | null;
  tags?: string[];
  linked_user_ids?: number[];
  // email types: personal | work | other
  email_addresses?: GreenhouseTypedValue[];
  // phone types: home | work | mobile | skype | other
  phone_numbers?: GreenhouseTypedValue[];
  // address types: home | work | other
  addresses?: GreenhouseTypedValue[];
  // website types: personal | company | portfolio | blog | other
  website_addresses?: GreenhouseTypedValue[];
  social_media_addresses?: { value: string }[];
  custom_fields?: Record<string, { name?: string; type?: string; value: any }>;
}

// POST /v3/candidates body (additionalProperties: false in the v3 schema)
export interface GreenhouseCandidateInput {
  first_name: string;
  last_name: string;
  company?: string;
  title?: string;
  email_addresses?: { value: string; type: 'personal' | 'work' | 'other' }[];
  phone_numbers?: {
    value: string;
    type: 'home' | 'work' | 'mobile' | 'skype' | 'other';
  }[];
  addresses?: { value: string; type: 'home' | 'work' | 'other' }[];
  website_addresses?: {
    value: string;
    type: 'personal' | 'company' | 'portfolio' | 'blog' | 'other';
  }[];
  social_media_addresses?: { value: string }[];
  can_email?: boolean;
  application?: { job_id: number } | { prospect: boolean };
}
