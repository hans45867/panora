// Bullhorn REST Placement entity (GET query/Placement): a candidate placed
// (hired) on a job order. Mapped to Panora's ATS offer.
// https://bullhorn.github.io/rest-api-docs/entityref.html#placement
import { BullhornRef } from '@@core/connections/ats/services/bullhorn/bullhorn.api';

export interface BullhornOfferOutput {
  id: number;
  candidate?: BullhornRef;
  jobOrder?: BullhornRef;
  jobSubmission?: BullhornRef;
  status?: string | null; // free text, e.g. "Submitted", "Approved", "Completed", "Terminated"
  employmentType?: string | null;
  salary?: number | null;
  payRate?: number | null;
  dateBegin?: number | null; // epoch ms
  dateEnd?: number | null;
  dateAdded?: number | null;
  dateLastModified?: number | null;
  [key: string]: any;
}

export type BullhornOfferInput = Partial<BullhornOfferOutput>;

export const BULLHORN_OFFER_FIELDS = [
  'id', 'candidate', 'jobOrder', 'jobSubmission', 'status', 'employmentType',
  'salary', 'payRate', 'dateBegin', 'dateEnd', 'dateAdded', 'dateLastModified',
].join(',');
