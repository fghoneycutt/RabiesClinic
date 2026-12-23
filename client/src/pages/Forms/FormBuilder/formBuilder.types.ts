import type { BiteReportField } from './biteReportFields';

export type QuestionType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'radio'
  | 'checkbox'
  | 'dropdown'
  | 'yes_no'
  | 'date'
  | 'file_upload'
  | 'content'
  | 'owner_information'
  | 'owner_information_ac'
  | 'animal_information'
  | 'animal_information_ac'
  | 'signature';
export type PeopleInformationRole =
  | 'owner'
  | 'suspected_owner'
  | 'victim'
  | 'other';

export type SubmissionField =
  | 'surrender_type'
  | 'owner_name'
  | 'owner_email'
  | 'owner_phone'
  | 'species'
  | 'animal_name'
  | 'organization_name'
  | BiteReportField;

export interface SubmissionMapping {
  questionId: string;

  // Used when the source is a field inside a special block.
  // Examples: full_name, email, phone, species, name.
  field?: string;

  // Optional display replacements for choice answers.
  // The original applicant answer remains unchanged.
  answerMappings?: Record<string, string>;
}

export type SubmissionMappings = Partial<
  Record<SubmissionField, SubmissionMapping>
>;

export interface Condition {
  questionId: string;
  operator: 'equals' | 'not_equals';
  values: string[];
}

export interface Question {
  id: string;
  type: QuestionType;
  label: string;
  required: boolean;
  staffOnly: boolean;
  options: string[];
  condition?: Condition;

  animalCountSource?: 'fixed' | 'question';
  animalCountQuestionId?: string;
  fileAccept?: string;
  allowMultipleFiles?: boolean;

  // Determines the role of a person in an internal report.
  peopleRole?: PeopleInformationRole;

  // Legacy property retained so existing saved definitions
  // can be migrated without losing their Surrender Type mapping.
  submissionField?: SubmissionField;
}

export interface Section {
  id: string;
  title: string;
  description: string;
  questions: Question[];
  condition?: Condition;
}

export interface QuestionGroup {
  sectionId: string;
  sectionTitle: string;
  questions: Question[];
}

export interface FormDefinition {
  schemaVersion: number;
  sections: Section[];
  submissionMappings?: SubmissionMappings;
}

export interface FormRecord {
  id: number;
  name: string;
  form_type?: string;
  description?: string;
  definition?: FormDefinition;
}

export interface QuestionLocation {
  sectionIndex: number;
  questionIndex: number;
}
