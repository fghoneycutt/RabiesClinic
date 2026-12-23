import type {
  FormDefinition,
  QuestionType,
  SubmissionField,
} from './formBuilder.types';

import { BITE_REPORT_FIELDS, type BiteReportField } from './biteReportFields';

export const emptyDefinition: FormDefinition = {
  schemaVersion: 1,
  sections: [],
  submissionMappings: {},
};

export const questionTypes: {
  value: QuestionType;
  label: string;
}[] = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'radio', label: 'Multiple Choice' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'date', label: 'Date' },
  { value: 'file_upload', label: 'File Upload / Attachment' },
  { value: 'content', label: 'Information / Text' },
  { value: 'owner_information', label: 'Owner Information' },
  { value: 'owner_information_ac', label: 'Owner Information - AC' },
  { value: 'animal_information_ac', label: 'Animal Information - AC' },
  { value: 'animal_information', label: 'Animal Information' },
  { value: 'signature', label: 'Signature' },
];

export const choiceTypes: QuestionType[] = [
  'radio',
  'checkbox',
  'dropdown',
];

export const isChoiceType = (type: QuestionType) =>
  choiceTypes.includes(type);

export const isSpecialBlock = (type: QuestionType) =>
  type === 'owner_information' ||
  type === 'owner_information_ac' ||
  type === 'animal_information' ||
  type === 'animal_information_ac';

export const getDefaultOptions = (type: QuestionType): string[] => {
  if (type === 'yes_no') return ['Yes', 'No'];

  if (isChoiceType(type)) {
    return ['Option 1', 'Option 2'];
  }

  return [];
};

export interface SubmissionFieldDefinition {
  value: SubmissionField;
  label: string;
  description: string;
  formTypes: string[];
}

export const submissionFields: SubmissionFieldDefinition[] = [
  {
    value: 'owner_name',
    label: 'Owner Name',
    description: 'The name of the person associated with the submission.',
    formTypes: ['surrender'],
  },
  {
    value: 'owner_email',
    label: 'Owner Email',
    description: 'The owner or applicant email address.',
    formTypes: ['surrender'],
  },
  {
    value: 'owner_phone',
    label: 'Owner Phone',
    description: 'The owner or applicant phone number.',
    formTypes: ['surrender'],
  },
  {
    value: 'species',
    label: 'Species',
    description: 'The species of the animal involved in the submission.',
    formTypes: ['surrender'],
  },
  {
    value: 'animal_name',
    label: 'Animal Name',
    description: 'The name of the animal involved in the submission.',
    formTypes: ['surrender'],
  },
  {
    value: 'surrender_type',
    label: 'Surrender Type',
    description: 'A short, administrator-defined category for the surrender.',
    formTypes: ['surrender'],
  },
  {
    value: 'organization_name',
    label: 'Organization Name',
    description: 'The name of the rescue group or organization applying.',
    formTypes: ['rescue'],
  },
  ...Object.entries(BITE_REPORT_FIELDS).map(([value, label]) => ({
    value: value as BiteReportField,
    label,
    description: `Fills "${label}" on the bite report PDF.`,
    formTypes: ['animal_control_report'],
  })),
];

// Fields exposed by the standard Owner Information block.
export const ownerInformationFields = [
  {
    value: 'full_name',
    label: 'Full Name',
  },
  {
    value: 'email',
    label: 'Email',
  },
  {
    value: 'phone',
    label: 'Phone',
  },
];

// Fields exposed by the standard Animal Information block.
export const animalInformationFields = [
  {
    value: 'species',
    label: 'Species',
  },
  {
    value: 'name',
    label: 'Animal Name',
  },
];