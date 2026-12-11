import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { bullhornDate } from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IOfferMapper } from '@ats/offer/types';
import {
  UnifiedAtsOfferInput,
  UnifiedAtsOfferOutput,
} from '@ats/offer/types/model.unified';
import { Injectable } from '@nestjs/common';
import { BullhornOfferInput, BullhornOfferOutput } from './types';

// Placement.status is free text per corporation; map the usual values.
function offerStatus(status?: string | null): string | null {
  const s = (status ?? '').toLowerCase();
  if (!s) return null;
  if (/terminat|cancel|reject|denied|declin/.test(s)) return 'DENIED';
  if (/approved/.test(s)) return 'APPROVED';
  if (/complete|active|placed|start/.test(s)) return 'SIGNED';
  if (/submit|request|pending/.test(s)) return 'APPROVAL_SENT';
  return status.toUpperCase();
}

@Injectable()
export class BullhornOfferMapper implements IOfferMapper {
  constructor(
    private mappersRegistry: MappersRegistry,
    private utils: Utils,
    private prisma: PrismaService,
  ) {
    this.mappersRegistry.registerService('ats', 'offer', 'bullhorn', this);
  }

  async desunify(
    source: UnifiedAtsOfferInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<BullhornOfferInput> {
    throw new Error('Creating offers (placements) is not supported for Bullhorn');
  }

  async unify(
    source: BullhornOfferOutput | BullhornOfferOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsOfferOutput | UnifiedAtsOfferOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source, connectionId);
    return Promise.all(source.map((p) => this.mapSingle(p, connectionId)));
  }

  /** The placement's job submission, else the application for the same candidate and job. */
  private async applicationId(
    p: BullhornOfferOutput,
    connectionId: string,
  ): Promise<string | null> {
    if (p.jobSubmission?.id) {
      const id = await this.utils.getApplicationUuidFromRemoteId(
        String(p.jobSubmission.id),
        connectionId,
      );
      if (id) return id;
    }
    if (!p.candidate?.id || !p.jobOrder?.id) return null;
    const [candidate, job] = await Promise.all([
      this.utils.getCandidateUuidFromRemoteId(String(p.candidate.id), connectionId),
      this.utils.getJobUuidFromRemoteId(String(p.jobOrder.id), connectionId),
    ]);
    if (!candidate || !job) return null;
    const app = await this.prisma.ats_applications.findFirst({
      where: {
        id_connection: connectionId,
        id_ats_candidate: candidate,
        id_ats_job: job,
      },
    });
    return app?.id_ats_application ?? null;
  }

  private async mapSingle(
    p: BullhornOfferOutput,
    connectionId: string,
  ): Promise<UnifiedAtsOfferOutput> {
    return {
      remote_id: String(p.id),
      remote_data: p,
      field_mappings: {},
      created_by: null,
      remote_created_at: bullhornDate(p.dateAdded),
      // A placement is a hire, not a sent offer: no sent/closed dates. dateEnd
      // (end of assignment), salary and pay rate stay in remote_data.
      sent_at: null,
      closed_at: null,
      start_date: bullhornDate(p.dateBegin),
      status: offerStatus(p.status),
      application_id: await this.applicationId(p, connectionId),
    };
  }
}
