import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { ICandidateMapper } from '@ats/candidate/types';
import {
  UnifiedAtsCandidateInput,
  UnifiedAtsCandidateOutput,
} from '@ats/candidate/types/model.unified';
import { Injectable } from '@nestjs/common';
import {
  WorkdayAddress,
  WorkdayCandidateInput,
  WorkdayCandidateOutput,
  WorkdayContactValue,
} from './types';

/** Normalise a Workday contact field (string, object or list) into {value, type}[]. */
export function workdayContactValues(
  v: WorkdayContactValue | undefined,
): { value: string; type: string | null }[] {
  if (v == null) return [];
  const items = Array.isArray(v) ? v : [v];
  const out: { value: string; type: string | null }[] = [];
  for (const it of items) {
    if (typeof it === 'string') {
      if (it.trim()) out.push({ value: it.trim(), type: null });
    } else if (it && typeof it === 'object') {
      const value = it.value ?? it.address ?? it.email ?? it.number ?? it.descriptor;
      if (value) out.push({ value: String(value), type: it.type ?? null });
    }
  }
  return out;
}

function formatAddress(a?: WorkdayAddress | null): string | null {
  if (!a) return null;
  const parts = [a.addressLine1, a.addressLine2, a.city, a.stateProvince, a.postalCode, a.country]
    .map((p) => (p ?? '').toString().trim())
    .filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

@Injectable()
export class WorkdayCandidateMapper implements ICandidateMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'candidate', 'workday', this);
  }

  async desunify(
    source: UnifiedAtsCandidateInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<WorkdayCandidateInput> {
    const email = (source.email_addresses || []).find((e) => e?.email_address)?.email_address;
    if (!source.first_name || !source.last_name || !email) {
      throw new ReferenceError(
        'Workday requires first_name, last_name and an email address to create a candidate',
      );
    }
    const out: WorkdayCandidateInput = {
      firstName: source.first_name,
      lastName: source.last_name,
      email,
    };
    const phone = (source.phone_numbers || []).find((p) => p?.phone_number)?.phone_number;
    if (phone) out.phone = phone;
    return out;
  }

  async unify(
    source: WorkdayCandidateOutput | WorkdayCandidateOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsCandidateOutput | UnifiedAtsCandidateOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source, connectionId);
    return Promise.all(source.map((c) => this.mapSingle(c, connectionId)));
  }

  private async mapSingle(
    c: WorkdayCandidateOutput,
    connectionId: string,
  ): Promise<UnifiedAtsCandidateOutput> {
    let first = c.firstName ?? null;
    let last = c.lastName ?? null;
    if (!first && !last && (c.fullName || c.descriptor)) {
      const parts = String(c.fullName || c.descriptor).trim().split(/\s+/);
      last = parts.length > 1 ? parts.pop() : null;
      first = parts.join(' ') || null;
    }
    return {
      remote_id: String(c.id),
      remote_data: c,
      field_mappings: {},
      first_name: first,
      last_name: last,
      company: null,
      title: null,
      locations: formatAddress(c.address),
      is_private: null,
      email_reachable: null,
      remote_created_at: c.createdOn ?? null,
      remote_modified_at: c.updatedOn ?? null,
      last_interaction_at: c.updatedOn ?? null,
      email_addresses: workdayContactValues(c.email).map((e) => ({
        email_address: e.value,
        email_address_type: (e.type || 'OTHER').toUpperCase(),
      })),
      phone_numbers: workdayContactValues(c.phone).map((p) => ({
        phone_number: p.value,
        phone_type: (p.type || 'OTHER').toUpperCase(),
      })),
      urls: [],
      // Workday ids for source, tags and job applications stay in remote_data.
    };
  }
}
