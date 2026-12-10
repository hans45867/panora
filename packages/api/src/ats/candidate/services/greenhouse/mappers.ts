import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { ICandidateMapper } from '@ats/candidate/types';
import {
  UnifiedAtsCandidateInput,
  UnifiedAtsCandidateOutput,
} from '@ats/candidate/types/model.unified';
import { Injectable } from '@nestjs/common';
import { GreenhouseCandidateInput, GreenhouseCandidateOutput } from './types';

const EMAIL_TYPES = ['personal', 'work', 'other'];
const PHONE_TYPES = ['home', 'work', 'mobile', 'skype', 'other'];

const toGhType = (t: string | undefined, allowed: string[], dflt: string) => {
  const v = (t || '').toLowerCase();
  return allowed.includes(v) ? v : dflt;
};

@Injectable()
export class GreenhouseCandidateMapper implements ICandidateMapper {
  constructor(private mappersRegistry: MappersRegistry) {
    this.mappersRegistry.registerService('ats', 'candidate', 'greenhouse', this);
  }

  async desunify(
    source: UnifiedAtsCandidateInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<GreenhouseCandidateInput> {
    if (!source.first_name || !source.last_name) {
      throw new ReferenceError(
        'Greenhouse requires first_name and last_name to create a candidate',
      );
    }
    const out: GreenhouseCandidateInput = {
      first_name: source.first_name,
      last_name: source.last_name,
    };
    if (source.company) out.company = source.company;
    if (source.title) out.title = source.title;
    if (source.email_reachable != null) out.can_email = source.email_reachable;

    const emails = (source.email_addresses || []).filter((e) => e?.email_address);
    if (emails.length) {
      out.email_addresses = emails.map((e) => ({
        value: e.email_address,
        type: toGhType(e.email_address_type, EMAIL_TYPES, 'work') as any,
      }));
    }
    const phones = (source.phone_numbers || []).filter((p) => p?.phone_number);
    if (phones.length) {
      out.phone_numbers = phones.map((p) => ({
        value: p.phone_number,
        type: toGhType(p.phone_type, PHONE_TYPES, 'work') as any,
      }));
    }
    for (const u of source.urls || []) {
      if (!u?.url) continue;
      const kind = (u.url_type || '').toUpperCase();
      if (kind === 'LINKEDIN' || kind === 'GITHUB') {
        (out.social_media_addresses ||= []).push({ value: u.url });
      } else {
        (out.website_addresses ||= []).push({
          value: u.url,
          type: kind === 'BLOG' ? 'blog' : kind === 'WEBSITE' ? 'personal' : 'other',
        });
      }
    }
    if (source.locations) {
      out.addresses = [{ value: source.locations, type: 'other' }];
    }
    return out;
  }

  async unify(
    source: GreenhouseCandidateOutput | GreenhouseCandidateOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsCandidateOutput | UnifiedAtsCandidateOutput[]> {
    if (!Array.isArray(source)) {
      return this.mapSingle(source, customFieldMappings);
    }
    return source.map((c) => this.mapSingle(c, customFieldMappings));
  }

  private mapSingle(
    c: GreenhouseCandidateOutput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): UnifiedAtsCandidateOutput {
    const field_mappings: Record<string, any> = {};
    for (const mapping of customFieldMappings || []) {
      const cf = c.custom_fields?.[mapping.remote_id];
      if (cf !== undefined) field_mappings[mapping.slug] = cf?.value ?? cf;
    }
    const urls = [
      ...(c.website_addresses || []).map((w) => ({
        url: w.value,
        url_type: w.type === 'blog' ? 'BLOG' : 'WEBSITE',
      })),
      ...(c.social_media_addresses || []).map((s) => ({
        url: s.value,
        url_type: /linkedin\./i.test(s.value)
          ? 'LINKEDIN'
          : /github\./i.test(s.value)
          ? 'GITHUB'
          : 'OTHER',
      })),
    ];
    return {
      remote_id: String(c.id),
      remote_data: c,
      field_mappings,
      first_name: c.first_name ?? null,
      last_name: c.last_name ?? null,
      company: c.company ?? null,
      title: c.title ?? null,
      locations: (c.addresses || []).map((a) => a.value).join('; ') || null,
      is_private: c.private ?? null,
      email_reachable: c.can_email ?? null,
      remote_created_at: c.created_at ?? null,
      remote_modified_at: c.updated_at ?? null,
      last_interaction_at: c.last_activity_at ?? null,
      email_addresses: (c.email_addresses || []).map((e) => ({
        email_address: e.value,
        email_address_type: (e.type || 'other').toUpperCase(),
      })),
      phone_numbers: (c.phone_numbers || []).map((p) => ({
        phone_number: p.value,
        phone_type: (p.type || 'other').toUpperCase(),
      })),
      urls,
      // Greenhouse tags are plain names (no ids), so they stay in remote_data
      // instead of going through Panora's tag objects.
    };
  }
}
