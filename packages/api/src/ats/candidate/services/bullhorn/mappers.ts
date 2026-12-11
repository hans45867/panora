import { bullhornDate } from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { ICandidateMapper } from '@ats/candidate/types';
import {
  UnifiedAtsCandidateInput,
  UnifiedAtsCandidateOutput,
} from '@ats/candidate/types/model.unified';
import { Injectable } from '@nestjs/common';
import {
  BullhornAddress,
  BullhornCandidateInput,
  BullhornCandidateOutput,
} from './types';

function formatAddress(a?: BullhornAddress | null): string | null {
  if (!a) return null;
  const parts = [a.address1, a.address2, a.city, a.state, a.zip, a.countryName]
    .map((p) => (p ?? '').toString().trim())
    .filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

@Injectable()
export class BullhornCandidateMapper implements ICandidateMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'candidate', 'bullhorn', this);
  }

  async desunify(
    source: UnifiedAtsCandidateInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<BullhornCandidateInput> {
    if (!source.first_name || !source.last_name) {
      throw new ReferenceError(
        'Bullhorn requires first_name and last_name to create a candidate',
      );
    }
    const out: BullhornCandidateInput = {
      firstName: source.first_name,
      lastName: source.last_name,
      name: `${source.first_name} ${source.last_name}`,
    };
    // Bullhorn has three email slots; the first two addresses go in email/email2.
    const emails = (source.email_addresses || [])
      .map((e) => e?.email_address)
      .filter(Boolean);
    if (emails[0]) out.email = emails[0];
    if (emails[1]) out.email2 = emails[1];
    for (const p of source.phone_numbers || []) {
      if (!p?.phone_number) continue;
      if ((p.phone_type || '').toUpperCase() === 'MOBILE') out.mobile ??= p.phone_number;
      else out.phone ??= p.phone_number;
    }
    if (source.company) out.companyName = source.company;
    if (source.title) out.occupation = source.title;

    if (customFieldMappings && source.field_mappings) {
      for (const [k, v] of Object.entries(source.field_mappings)) {
        const mapping = customFieldMappings.find((m) => m.slug === k);
        if (mapping) out[mapping.remote_id] = v;
      }
    }
    return out;
  }

  async unify(
    source: BullhornCandidateOutput | BullhornCandidateOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsCandidateOutput | UnifiedAtsCandidateOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source, customFieldMappings);
    return source.map((c) => this.mapSingle(c, customFieldMappings));
  }

  private mapSingle(
    c: BullhornCandidateOutput,
    customFieldMappings?: { slug: string; remote_id: string }[],
  ): UnifiedAtsCandidateOutput {
    const field_mappings: Record<string, any> = {};
    for (const m of customFieldMappings || []) {
      if (c[m.remote_id] !== undefined) field_mappings[m.slug] = c[m.remote_id];
    }
    let first = c.firstName ?? null;
    let last = c.lastName ?? null;
    if (!first && !last && c.name) {
      const parts = String(c.name).trim().split(/\s+/);
      last = parts.length > 1 ? parts.pop() : null;
      first = parts.join(' ') || null;
    }
    const emails = [c.email, c.email2, c.email3]
      .map((e) => (e ?? '').trim())
      .filter(Boolean);
    const phones: { phone_number: string; phone_type: string }[] = [];
    if (c.mobile) phones.push({ phone_number: c.mobile, phone_type: 'MOBILE' });
    if (c.phone) phones.push({ phone_number: c.phone, phone_type: 'HOME' });
    if (c.workPhone) phones.push({ phone_number: c.workPhone, phone_type: 'WORK' });
    return {
      remote_id: String(c.id),
      remote_data: c,
      field_mappings,
      first_name: first,
      last_name: last,
      company: c.companyName ?? null,
      title: c.occupation ?? null,
      locations: formatAddress(c.address),
      is_private: null,
      email_reachable: c.massMailOptOut == null ? null : !c.massMailOptOut,
      remote_created_at: bullhornDate(c.dateAdded),
      remote_modified_at: bullhornDate(c.dateLastModified),
      last_interaction_at: bullhornDate(c.dateLastComment ?? c.dateLastModified),
      email_addresses: emails.map((email, i) => ({
        email_address: email,
        // Bullhorn does not type its email slots; the first is the main one.
        email_address_type: i === 0 ? 'PERSONAL' : 'OTHER',
      })),
      phone_numbers: phones,
      urls: [],
      // Status, source and owner stay in remote_data.
    };
  }
}
