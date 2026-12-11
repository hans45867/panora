// Bullhorn REST Candidate entity (GET query/Candidate, PUT entity/Candidate).
// https://bullhorn.github.io/rest-api-docs/entityref.html#candidate
import { BullhornRef } from '@@core/connections/ats/services/bullhorn/bullhorn.api';

export interface BullhornAddress {
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  countryName?: string | null;
  countryCode?: string | null;
  countryID?: number | null;
}

export interface BullhornCandidateOutput {
  id: number;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  email?: string | null;
  email2?: string | null;
  email3?: string | null;
  phone?: string | null;
  mobile?: string | null;
  workPhone?: string | null;
  companyName?: string | null;
  occupation?: string | null;
  address?: BullhornAddress | null;
  status?: string | null;
  source?: string | null;
  owner?: BullhornRef;
  massMailOptOut?: boolean | null;
  isDeleted?: boolean | null;
  dateAdded?: number | null; // epoch ms
  dateLastModified?: number | null;
  dateLastComment?: number | null;
  [key: string]: any;
}

export interface BullhornCandidateInput {
  firstName: string;
  lastName: string;
  name: string;
  email?: string;
  email2?: string;
  phone?: string;
  mobile?: string;
  companyName?: string;
  occupation?: string;
  address?: BullhornAddress;
  [key: string]: any; // custom field mappings
}

// Fields requested on every read, so sync and create return the same shape.
export const BULLHORN_CANDIDATE_FIELDS = [
  'id', 'firstName', 'lastName', 'name', 'email', 'email2', 'email3',
  'phone', 'mobile', 'workPhone', 'companyName', 'occupation', 'address',
  'status', 'source', 'owner', 'massMailOptOut', 'isDeleted',
  'dateAdded', 'dateLastModified', 'dateLastComment',
].join(',');
