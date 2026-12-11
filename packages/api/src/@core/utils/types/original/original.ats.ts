import {
  GreenhouseApplicationInput,
  GreenhouseApplicationOutput,
} from '@ats/application/services/greenhouse/types';
import {
  GreenhouseCandidateInput,
  GreenhouseCandidateOutput,
} from '@ats/candidate/services/greenhouse/types';
import {
  GreenhouseJobInput,
  GreenhouseJobOutput,
} from '@ats/job/services/greenhouse/types';
import {
  WorkdayApplicationInput,
  WorkdayApplicationOutput,
} from '@ats/application/services/workday/types';
import {
  WorkdayCandidateInput,
  WorkdayCandidateOutput,
} from '@ats/candidate/services/workday/types';
import { WorkdayJobInput, WorkdayJobOutput } from '@ats/job/services/workday/types';
import {
  BullhornApplicationInput,
  BullhornApplicationOutput,
} from '@ats/application/services/bullhorn/types';
import {
  BullhornCandidateInput,
  BullhornCandidateOutput,
} from '@ats/candidate/services/bullhorn/types';
import { BullhornJobInput, BullhornJobOutput } from '@ats/job/services/bullhorn/types';
import {
  BullhornOfferInput,
  BullhornOfferOutput,
} from '@ats/offer/services/bullhorn/types';
/* INPUT */

import {
  AshbyActivityInput,
  AshbyActivityOutput,
} from '@ats/activity/services/ashby/types';
import {
  AshbyApplicationInput,
  AshbyApplicationOutput,
} from '@ats/application/services/ashby/types';
import {
  AshbyAttachmentInput,
  AshbyAttachmentOutput,
} from '@ats/attachment/services/ashby/types';
import {
  AshbyCandidateInput,
  AshbyCandidateOutput,
} from '@ats/candidate/services/ashby/types';
import {
  AshbyDepartmentInput,
  AshbyDepartmentOutput,
} from '@ats/department/services/ashby/types';
import {
  AshbyInterviewInput,
  AshbyInterviewOutput,
} from '@ats/interview/services/ashby/types';
import { AshbyJobInput, AshbyJobOutput } from '@ats/job/services/ashby/types';
import {
  AshbyJobInterviewStageInput,
  AshbyJobInterviewStageOutput,
} from '@ats/jobinterviewstage/services/ashby/types';
import {
  AshbyOfferInput,
  AshbyOfferOutput,
} from '@ats/offer/services/ashby/types';
import {
  AshbyOfficeInput,
  AshbyOfficeOutput,
} from '@ats/office/services/ashby/types';
import {
  AshbyRejectReasonInput,
  AshbyRejectReasonOutput,
} from '@ats/rejectreason/services/ashby/types';
import { AshbyTagInput, AshbyTagOutput } from '@ats/tag/services/ashby/types';
import {
  AshbyUserInput,
  AshbyUserOutput,
} from '@ats/user/services/ashby/types';

/* activity */
export type OriginalActivityInput = AshbyActivityInput;

/* application */
export type OriginalApplicationInput =
  | AshbyApplicationInput
  | GreenhouseApplicationInput
  | WorkdayApplicationInput
  | BullhornApplicationInput;

/* attachment */
export type OriginalAttachmentInput = AshbyAttachmentInput;

/* candidate */
export type OriginalCandidateInput =
  | AshbyCandidateInput
  | GreenhouseCandidateInput
  | WorkdayCandidateInput
  | BullhornCandidateInput;

/* department */
export type OriginalDepartmentInput = AshbyDepartmentInput;

/* interview */
export type OriginalInterviewInput = AshbyInterviewInput;

/* jobinterviewstage */
export type OriginalJobInterviewStageInput = AshbyJobInterviewStageInput;

/* job */
export type OriginalJobInput =
  | AshbyJobInput
  | GreenhouseJobInput
  | WorkdayJobInput
  | BullhornJobInput;

/* offer */
export type OriginalOfferInput = AshbyOfferInput | BullhornOfferInput;

/* office */
export type OriginalOfficeInput = AshbyOfficeInput;

/* rejectreason */
export type OriginalRejectReasonInput = AshbyRejectReasonInput;

/* scorecard */
export type OriginalScoreCardInput = any;

/* tag */
export type OriginalTagInput = AshbyTagInput;

/* user */
export type OriginalUserInput = AshbyUserInput;

/* eeocs */
export type OriginalEeocsInput = any;

export type AtsObjectInput =
  | OriginalActivityInput
  | OriginalApplicationInput
  | OriginalAttachmentInput
  | OriginalCandidateInput
  | OriginalDepartmentInput
  | OriginalInterviewInput
  | OriginalJobInterviewStageInput
  | OriginalJobInput
  | OriginalOfferInput
  | OriginalOfficeInput
  | OriginalRejectReasonInput
  | OriginalScoreCardInput
  | OriginalTagInput
  | OriginalUserInput
  | OriginalEeocsInput;

/* OUTPUT */

/* activity */
export type OriginalActivityOutput = AshbyActivityOutput;

/* application */
export type OriginalApplicationOutput =
  | AshbyApplicationOutput
  | GreenhouseApplicationOutput
  | WorkdayApplicationOutput
  | BullhornApplicationOutput;

/* attachment */
export type OriginalAttachmentOutput = AshbyAttachmentOutput;

/* candidate */
export type OriginalCandidateOutput =
  | AshbyCandidateOutput
  | GreenhouseCandidateOutput
  | WorkdayCandidateOutput
  | BullhornCandidateOutput;

/* department */
export type OriginalDepartmentOutput = AshbyDepartmentOutput;

/* interview */
export type OriginalInterviewOutput = AshbyInterviewOutput;

/* jobinterviewstage */
export type OriginalJobInterviewStageOutput = AshbyJobInterviewStageOutput;

/* job */
export type OriginalJobOutput =
  | AshbyJobOutput
  | GreenhouseJobOutput
  | WorkdayJobOutput
  | BullhornJobOutput;


/* offer */
export type OriginalOfferOutput = AshbyOfferOutput | BullhornOfferOutput;

/* office */
export type OriginalOfficeOutput = AshbyOfficeOutput;

/* rejectreason */
export type OriginalRejectReasonOutput = AshbyRejectReasonOutput;

/* scorecard */
export type OriginalScoreCardOutput = any;

/* tag */
export type OriginalTagOutput = AshbyTagOutput;

/* user */
export type OriginalUserOutput = AshbyUserOutput;

/* eeocs */
export type OriginalEeocsOutput = any;

export type AtsObjectOutput =
  | OriginalActivityOutput
  | OriginalApplicationOutput
  | OriginalAttachmentOutput
  | OriginalCandidateOutput
  | OriginalDepartmentOutput
  | OriginalInterviewOutput
  | OriginalJobInterviewStageOutput
  | OriginalJobOutput
  | OriginalOfferOutput
  | OriginalOfficeOutput
  | OriginalRejectReasonOutput
  | OriginalScoreCardOutput
  | OriginalTagOutput
  | OriginalUserOutput
  | OriginalEeocsOutput;
