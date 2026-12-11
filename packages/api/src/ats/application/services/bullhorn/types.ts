// Bullhorn REST JobSubmission entity (GET query/JobSubmission): a candidate
// submitted to a job order, i.e. an application.
// https://bullhorn.github.io/rest-api-docs/entityref.html#jobsubmission
import { BullhornRef } from '@@core/connections/ats/services/bullhorn/bullhorn.api';

export interface BullhornApplicationOutput {
  id: number;
  candidate?: BullhornRef;
  jobOrder?: BullhornRef;
  status?: string | null; // free text, e.g. "Submitted", "Interview Scheduled", "Client Rejected"
  source?: string | null;
  sendingUser?: BullhornRef;
  isDeleted?: boolean | null;
  dateAdded?: number | null; // epoch ms
  dateWebResponse?: number | null;
  dateLastModified?: number | null;
  [key: string]: any;
}

export type BullhornApplicationInput = Partial<BullhornApplicationOutput>;

export const BULLHORN_APPLICATION_FIELDS = [
  'id', 'candidate', 'jobOrder', 'status', 'source', 'sendingUser',
  'isDeleted', 'dateAdded', 'dateWebResponse', 'dateLastModified',
].join(',');
