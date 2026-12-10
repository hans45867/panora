-- Greenhouse (ATS) connector: additive migration for an existing database.
-- Restores the 18 ats_* tables removed in PR #721 and adds the ats_greenhouse
-- connector flag. Safe to re-run (IF NOT EXISTS). Fresh installs get this from init.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS ats_users
(
 id_ats_user        uuid NOT NULL,
 remote_id          text NULL,
 first_name         text NULL,
 last_name          text NULL,
 email              text NULL,
 disabled           boolean NULL,
 access_role        text NULL,
 remote_created_at  timestamp NULL,
 remote_modified_at timestamp NULL,
 created_at         timestamp NOT NULL,
 modified_at        timestamp NOT NULL,
 id_connection      uuid NOT NULL,
 CONSTRAINT PK_ats_users PRIMARY KEY ( id_ats_user )
);

COMMENT ON COLUMN ats_users.access_role IS 'The user''s role. Possible values include: SUPER_ADMIN, ADMIN, TEAM_MEMBER, LIMITED_TEAM_MEMBER, INTERVIEWER. In cases where there is no clear mapping, the original value passed through will be returned.';

CREATE TABLE IF NOT EXISTS ats_reject_reasons
(
 id_ats_reject_reason uuid NOT NULL,
 name                 text NULL,
 remote_id            text NULL,
 modified_at          timestamp with time zone NOT NULL,
 created_at           timestamp with time zone NOT NULL,
 id_connection        uuid NOT NULL,
 CONSTRAINT PK_ats_reject_reasons PRIMARY KEY ( id_ats_reject_reason )
);

CREATE TABLE IF NOT EXISTS ats_offices
(
 id_ats_office uuid NOT NULL,
 remote_id     text NULL,
 created_at    timestamp with time zone NOT NULL,
 modified_at   timestamp with time zone NOT NULL,
 name          text NULL,
 location      text NULL,
 id_connection uuid NOT NULL,
 CONSTRAINT PK_ats_offices PRIMARY KEY ( id_ats_office )
);

COMMENT ON TABLE ats_offices IS 'The Office object is used to represent an office within a company. A given Job has the Office ID in its offices field.';

CREATE TABLE IF NOT EXISTS ats_jobs
(
 id_ats_job        uuid NOT NULL,
 name              text NULL,
 description       text NULL,
 code              text NULL,
 status            text NULL,
 type              text NULL,
 confidential      boolean NULL,
 ats_departments   text[] NULL,
 ats_offices       text[] NULL,
 managers          text[] NULL,
 recruiters        text[] NULL,
 remote_id         text NULL,
 remote_created_at timestamp with time zone NULL,
 remote_updated_at timestamp with time zone NULL,
 created_at        timestamp with time zone NOT NULL,
 modified_at       timestamp with time zone NOT NULL,
 id_connection     uuid NOT NULL,
 CONSTRAINT PK_ats_jobs PRIMARY KEY ( id_ats_job )
);

COMMENT ON TABLE ats_jobs IS 'The Job object can be used to track any jobs that are currently or will be open/closed for applications.';

COMMENT ON COLUMN ats_jobs.description IS 'the jobs description';

COMMENT ON COLUMN ats_jobs.status IS 'The job''s status. Possible values include: OPEN, CLOSED, DRAFT, ARCHIVED, PENDING. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_jobs.type IS 'The job''s type. Possible values include: POSTING, REQUISITION, PROFILE. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_jobs.ats_departments IS 'UUIDs of ats_department objects for this ats_Job';

COMMENT ON COLUMN ats_jobs.ats_offices IS 'IDs of Office objects for this Job.';

COMMENT ON COLUMN ats_jobs.managers IS 'IDs of RemoteUser objects that serve as hiring managers for this Job.';

COMMENT ON COLUMN ats_jobs.recruiters IS 'IDs of RemoteUser objects that serve as recruiters for this Job.';

CREATE TABLE IF NOT EXISTS ats_departments
(
 id_ats_department uuid NOT NULL,
 name              text NULL,
 remote_id         text NULL,
 created_at        timestamp with time zone NOT NULL,
 modified_at       timestamp with time zone NOT NULL,
 id_connection     uuid NOT NULL,
 CONSTRAINT PK_ats_departments PRIMARY KEY ( id_ats_department )
);

CREATE TABLE IF NOT EXISTS ats_candidates
(
 id_ats_candidate    uuid NOT NULL,
 remote_id           text NULL,
 created_at          timestamp with time zone NOT NULL,
 modified_at         timestamp with time zone NOT NULL,
 first_name          text NULL,
 last_name           text NULL,
 company             text NULL,
 title               text NULL,
 remote_created_at   timestamp with time zone NULL,
 remote_modified_at  timestamp with time zone NULL,
 last_interaction_at timestamp with time zone NULL,
 is_private          boolean NULL,
 email_reachable     boolean NULL,
 locations           text NULL,
 tags                text[] NULL,
 id_connection       uuid NOT NULL,
 CONSTRAINT PK_ats_candidates PRIMARY KEY ( id_ats_candidate )
);

COMMENT ON COLUMN ats_candidates.first_name IS 'candidate''s first name.';

COMMENT ON COLUMN ats_candidates.last_name IS 'candidate''s last name.';

COMMENT ON COLUMN ats_candidates.company IS 'The candidate''s current company';

COMMENT ON COLUMN ats_candidates.title IS 'The candidate''s current title';

COMMENT ON COLUMN ats_candidates.email_reachable IS 'can the candidate be emailed';

COMMENT ON COLUMN ats_candidates.tags IS 'array of id_ats_candidate_tag';

CREATE TABLE IF NOT EXISTS ats_candidate_tags
(
 id_ats_candidate_tag uuid NOT NULL,
 name                 text NULL,
 remote_id            text NULL,
 created_at           timestamp with time zone NOT NULL,
 modified_at          timestamp with time zone NOT NULL,
 id_connection        uuid NOT NULL,
 CONSTRAINT PK_ats_candidate_tags PRIMARY KEY ( id_ats_candidate_tag )
);

CREATE TABLE IF NOT EXISTS ats_job_interview_stages
(
 id_ats_job_interview_stage uuid NOT NULL,
 name                       text NULL,
 stage_order                int NULL,
 remote_id                  text NULL,
 created_at                 timestamp with time zone NOT NULL,
 modified_at                timestamp with time zone NOT NULL,
 id_ats_job                 uuid NULL,
 id_connection              uuid NOT NULL,
 CONSTRAINT PK_ats_job_interview_stages PRIMARY KEY ( id_ats_job_interview_stage )
);

CREATE INDEX IF NOT EXISTS FK_ATS_Jobs_ATS_JobInterview_ID ON ats_job_interview_stages
(
 id_ats_job
);

COMMENT ON TABLE ats_job_interview_stages IS 'The JobInterviewStage object is used to represent a particular recruiting stage for an Application. A given Application typically has the JobInterviewStage object represented in the current_stage field.';

COMMENT ON COLUMN ats_job_interview_stages.id_ats_job IS 'This field is populated only if the stage is specific to a particular job. If the stage is generic, this field will not be populated.';

CREATE TABLE IF NOT EXISTS ats_eeocs
(
 id_ats_eeoc       uuid NOT NULL,
 id_ats_candidate  uuid NULL,
 submitted_at      timestamp with time zone NULL,
 race              text NULL,
 gender            text NULL,
 veteran_status    text NULL,
 disability_status text NULL,
 remote_id         text NULL,
 created_at        timestamp with time zone NOT NULL,
 modified_at       timestamp with time zone NOT NULL,
 id_connection     uuid NOT NULL,
 CONSTRAINT PK_ats_eeocs PRIMARY KEY ( id_ats_eeoc )
);

CREATE INDEX IF NOT EXISTS FK_candidate_eeocsid ON ats_eeocs
(
 id_ats_candidate
);

COMMENT ON TABLE ats_eeocs IS 'The EEOC object is used to represent the Equal Employment Opportunity Commission information for a candidate (race, gender, veteran status, disability status).';

COMMENT ON COLUMN ats_eeocs.race IS 'The candidate''s race. Possible values include: AMERICAN_INDIAN_OR_ALASKAN_NATIVE, ASIAN, BLACK_OR_AFRICAN_AMERICAN, HISPANIC_OR_LATINO, WHITE, NATIVE_HAWAIIAN_OR_OTHER_PACIFIC_ISLANDER, TWO_OR_MORE_RACES, DECLINE_TO_SELF_IDENTIFY. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_eeocs.gender IS 'The candidate''s gender. Possible values include: MALE, FEMALE, NON-BINARY, OTHER, DECLINE_TO_SELF_IDENTIFY. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_eeocs.veteran_status IS 'The candidate''s veteran status. Possible values include: I_AM_NOT_A_PROTECTED_VETERAN, I_IDENTIFY_AS_ONE_OR_MORE_OF_THE_CLASSIFICATIONS_OF_A_PROTECTED_VETERAN, I_DONT_WISH_TO_ANSWER. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_eeocs.disability_status IS 'The candidate''s disability status. Possible values include: YES_I_HAVE_A_DISABILITY_OR_PREVIOUSLY_HAD_A_DISABILITY, NO_I_DONT_HAVE_A_DISABILITY, I_DONT_WISH_TO_ANSWER. In cases where there is no clear mapping, the original value passed through will be returned.';

CREATE TABLE IF NOT EXISTS ats_candidate_urls
(
 id_ats_candidate_url uuid NOT NULL,
 value                text NULL,
 type                 text NULL,
 created_at           timestamp with time zone NOT NULL,
 modified_at          timestamp with time zone NOT NULL,
 id_ats_candidate     uuid NOT NULL,
 CONSTRAINT PK_ats_candidate_urls PRIMARY KEY ( id_ats_candidate_url )
);

CREATE INDEX IF NOT EXISTS FK_candidate_url_ID ON ats_candidate_urls
(
 id_ats_candidate
);

CREATE TABLE IF NOT EXISTS ats_candidate_phone_numbers
(
 id_ats_candidate_phone_number uuid NOT NULL,
 value                         text NULL,
 type                          text NULL,
 created_at                    timestamp with time zone NOT NULL,
 modified_at                   timestamp with time zone NOT NULL,
 id_ats_candidate              uuid NOT NULL,
 CONSTRAINT PK_ats_candidate_phone_numbers PRIMARY KEY ( id_ats_candidate_phone_number )
);

CREATE INDEX IF NOT EXISTS FK_candidate_phone_id ON ats_candidate_phone_numbers
(
 id_ats_candidate
);

COMMENT ON COLUMN ats_candidate_phone_numbers.type IS 'can be PERSONAL, PRO...';

CREATE TABLE IF NOT EXISTS ats_candidate_email_addresses
(
 id_ats_candidate_email_address uuid NOT NULL,
 value                          text NULL,
 type                           text NULL,
 created_at                     timestamp with time zone NOT NULL,
 modified_at                    timestamp with time zone NOT NULL,
 id_ats_candidate               uuid NOT NULL,
 CONSTRAINT PK_ats_candidate_email_addresses PRIMARY KEY ( id_ats_candidate_email_address )
);

CREATE INDEX IF NOT EXISTS FK_candidate_email_ID ON ats_candidate_email_addresses
(
 id_ats_candidate
);

CREATE TABLE IF NOT EXISTS ats_candidate_attachments
(
 id_ats_candidate_attachment uuid NOT NULL,
 remote_id                   text NULL,
 file_url                    text NULL,
 file_name                   text NULL,
 remote_created_at           timestamp with time zone NULL,
 remote_modified_at          timestamp with time zone NULL,
 file_type                   text NULL,
 created_at                  timestamp with time zone NOT NULL,
 modified_at                 timestamp with time zone NOT NULL,
 id_ats_candidate            uuid NOT NULL,
 id_connection               uuid NOT NULL,
 CONSTRAINT PK_ats_candidate_attachments PRIMARY KEY ( id_ats_candidate_attachment )
);

CREATE INDEX IF NOT EXISTS FK_ats_candidate_attachment_candidateID_Index ON ats_candidate_attachments
(
 id_ats_candidate
);

COMMENT ON COLUMN ats_candidate_attachments.file_type IS 'Can be RESUME, COVER_LETTER, OFFER_LETTER, OTHER';

CREATE TABLE IF NOT EXISTS ats_applications
(
 id_ats_application uuid NOT NULL,
 remote_id          text NULL,
 applied_at         timestamp with time zone NULL,
 rejected_at        timestamp with time zone NULL,
 offers             text[] NULL,
 "source"           text NULL,
 credited_to        uuid NULL,
 current_stage      uuid NULL,
 reject_reason      text NULL,
 id_ats_candidate   uuid NULL,
 id_ats_job         uuid NULL,
 created_at         timestamp with time zone NOT NULL,
 modified_at        timestamp with time zone NOT NULL,
 id_connection      uuid NOT NULL,
 CONSTRAINT PK_ats_applications PRIMARY KEY ( id_ats_application )
);

CREATE INDEX IF NOT EXISTS FK_ats_application_ATS_JOB_ID ON ats_applications
(
 id_ats_job
);

CREATE INDEX IF NOT EXISTS FK_ats_application_atsCandidateId ON ats_applications
(
 id_ats_candidate
);

COMMENT ON COLUMN ats_applications."source" IS 'the applications source';

COMMENT ON COLUMN ats_applications.credited_to IS 'The user credited for this application.';

COMMENT ON COLUMN ats_applications.current_stage IS 'this is an id_ats_job_interview_stage';

CREATE TABLE IF NOT EXISTS ats_activities
(
 id_ats_activity   uuid NOT NULL,
 activity_type     text NULL,
 subject           text NULL,
 body              text NULL,
 visibility        text NULL,
 id_ats_candidate  uuid NULL,
 remote_id         text NULL,
 remote_created_at timestamp with time zone NULL,
 created_at        timestamp with time zone NOT NULL,
 modified_at       timestamp with time zone NOT NULL,
 id_connection     uuid NOT NULL,
 CONSTRAINT PK_ats_activities PRIMARY KEY ( id_ats_activity )
);

CREATE INDEX IF NOT EXISTS FK_activity_candidate ON ats_activities
(
 id_ats_candidate
);

COMMENT ON COLUMN ats_activities.activity_type IS 'The activity''s type. Possible values include: NOTE, EMAIL, OTHER. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_activities.subject IS 'The activity''s subject.';

COMMENT ON COLUMN ats_activities.body IS 'The activity''s body.';

COMMENT ON COLUMN ats_activities.visibility IS 'The activity''s visibility. Possible values include: ADMIN_ONLY, PUBLIC, PRIVATE. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_activities.id_ats_candidate IS 'The activity’s candidate.';

CREATE TABLE IF NOT EXISTS ats_offers
(
 id_ats_offer       uuid NOT NULL,
 remote_id          text NULL,
 created_by         uuid NULL,
 remote_created_at  timestamp with time zone NULL,
 closed_at          timestamp with time zone NULL,
 sent_at            timestamp with time zone NULL,
 start_date         timestamp with time zone NULL,
 status             text NULL,
 created_at         timestamp with time zone NOT NULL,
 modified_at        timestamp with time zone NOT NULL,
 id_ats_application uuid NOT NULL,
 id_connection      uuid NOT NULL,
 CONSTRAINT PK_ats_offers PRIMARY KEY ( id_ats_offer )
);

CREATE INDEX IF NOT EXISTS FK_ats_offers_applicationID ON ats_offers
(
 id_ats_application
);

COMMENT ON COLUMN ats_offers.created_by IS 'the ats_user who created this ID';

COMMENT ON COLUMN ats_offers.status IS 'The offer''s status. Possible values include: DRAFT, APPROVAL-SENT, APPROVED, SENT, SENT-MANUALLY, OPENED, DENIED, SIGNED, DEPRECATED. In cases where there is no clear mapping, the original value passed through will be returned.';

CREATE TABLE IF NOT EXISTS ats_interviews
(
 id_ats_interview           uuid NOT NULL,
 status                     text NULL,
 organized_by               uuid NULL,
 interviewers               text[] NULL,
 location                   text NULL,
 start_at                   timestamp with time zone NULL,
 end_at                     timestamp with time zone NULL,
 remote_created_at          timestamp with time zone NULL,
 remote_updated_at          timestamp with time zone NULL,
 remote_id                  text NULL,
 id_ats_application         uuid NULL,
 id_ats_job_interview_stage uuid NULL,
 created_at                 timestamp with time zone NOT NULL,
 modified_at                timestamp with time zone NOT NULL,
 id_connection              uuid NOT NULL,
 CONSTRAINT PK_ats_interviews PRIMARY KEY ( id_ats_interview )
);

CREATE INDEX IF NOT EXISTS FK_applications_interviews ON ats_interviews
(
 id_ats_application
);

CREATE INDEX IF NOT EXISTS FK_id_ats_job_interview_stageID ON ats_interviews
(
 id_ats_job_interview_stage
);

COMMENT ON COLUMN ats_interviews.status IS 'The interview''s status. Possible values include: SCHEDULED, AWAITING_FEEDBACK, COMPLETE. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_interviews.organized_by IS 'The user organizing the interview. Data is a id_ats_user.';

COMMENT ON COLUMN ats_interviews.interviewers IS 'Array of RemoteUser IDs.';

COMMENT ON COLUMN ats_interviews.id_ats_job_interview_stage IS 'The stage of the interview.';

CREATE TABLE IF NOT EXISTS ats_scorecards
(
 id_ats_scorecard       uuid NOT NULL,
 overall_recommendation text NULL,
 id_ats_application     uuid NULL,
 id_ats_interview       uuid NULL,
 remote_id              text NULL,
 remote_created_at      timestamp with time zone NULL,
 submitted_at           timestamp with time zone NULL,
 created_at             timestamp with time zone NOT NULL,
 modified_at            timestamp with time zone NOT NULL,
 id_connection          uuid NOT NULL,
 CONSTRAINT PK_ats_scorecards PRIMARY KEY ( id_ats_scorecard )
);

CREATE INDEX IF NOT EXISTS FK_applications_scorecard ON ats_scorecards
(
 id_ats_application
);

CREATE INDEX IF NOT EXISTS FK_interviews_scorecards ON ats_scorecards
(
 id_ats_interview
);

COMMENT ON COLUMN ats_scorecards.overall_recommendation IS 'The inteviewer''s recommendation. Possible values include: DEFINITELY_NO, NO, YES, STRONG_YES, NO_DECISION. In cases where there is no clear mapping, the original value passed through will be returned.';

COMMENT ON COLUMN ats_scorecards.id_ats_application IS 'The application being scored.';

COMMENT ON COLUMN ats_scorecards.id_ats_interview IS 'The interview being scored.';

ALTER TABLE connector_sets ADD COLUMN IF NOT EXISTS ats_greenhouse boolean NULL;
UPDATE connector_sets SET ats_greenhouse = TRUE WHERE ats_greenhouse IS NULL;

COMMIT;
