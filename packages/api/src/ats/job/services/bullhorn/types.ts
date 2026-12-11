// Bullhorn REST JobOrder entity (GET query/JobOrder).
// https://bullhorn.github.io/rest-api-docs/entityref.html#joborder
import { BullhornRef } from '@@core/connections/ats/services/bullhorn/bullhorn.api';

export interface BullhornJobOutput {
  id: number;
  title?: string | null;
  status?: string | null; // free text, configurable per corporation
  isOpen?: boolean | null;
  isPublic?: number | boolean | null;
  employmentType?: string | null;
  description?: string | null;
  publicDescription?: string | null;
  externalID?: string | null;
  clientCorporation?: BullhornRef; // { id, name }
  clientContact?: BullhornRef; // { id, firstName, lastName }
  owner?: BullhornRef; // { id, firstName, lastName }
  address?: Record<string, any> | null;
  isDeleted?: boolean | null;
  dateAdded?: number | null; // epoch ms
  dateLastModified?: number | null;
  dateClosed?: number | null;
  [key: string]: any;
}

export type BullhornJobInput = Partial<BullhornJobOutput>;

export const BULLHORN_JOB_FIELDS = [
  'id', 'title', 'status', 'isOpen', 'isPublic', 'employmentType',
  'description', 'publicDescription', 'externalID', 'clientCorporation',
  'clientContact', 'owner', 'address', 'isDeleted', 'dateAdded',
  'dateLastModified', 'dateClosed',
].join(',');
