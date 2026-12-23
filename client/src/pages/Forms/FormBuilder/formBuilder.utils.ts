
import { emptyDefinition } from './formBuilder.constants';
import { BITE_REPORT_FIELDS } from './biteReportFields';

import type {
  Condition,
  FormDefinition,
  PeopleInformationRole,
  Question,
  SubmissionField,
  SubmissionMapping,
} from './formBuilder.types';

export const createId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const canBeBranchingSource = (question: Question) =>
  !question.staffOnly &&
  question.type !== 'content' &&
  question.type !== 'file_upload' &&
  question.type !== 'signature' &&
  question.type !== 'owner_information' &&
  question.type !== 'animal_information';

export function normalizeCondition(value: any): Condition | undefined {
  if (!value || typeof value !== 'object' || !value.questionId) {
    return undefined;
  }

  const values = Array.isArray(value.values)
    ? value.values
    : value.value
      ? [value.value]
      : [];

  return {
    questionId: value.questionId,
    operator:
      value.operator === 'not_equals' ? 'not_equals' : 'equals',
    values,
  };
}

const submissionFields: SubmissionField[] = [
  'surrender_type',
  'owner_name',
  'owner_email',
  'owner_phone',
  'species',
  'animal_name',
  'organization_name',
  ...(Object.keys(BITE_REPORT_FIELDS) as SubmissionField[]),
];

function normalizeSubmissionField(
  value: unknown
): SubmissionField | undefined {
  if (
    typeof value === 'string' &&
    submissionFields.includes(value as SubmissionField)
  ) {
    return value as SubmissionField;
  }

  return undefined;
}

function normalizePeopleRole(
  value: unknown
): PeopleInformationRole {
  const validRoles: PeopleInformationRole[] = [
    'owner',
    'suspected_owner',
    'victim',
    'other',
  ];

  if (
    typeof value === 'string' &&
    validRoles.includes(value as PeopleInformationRole)
  ) {
    return value as PeopleInformationRole;
  }

  return 'owner';
}

function normalizeSubmissionMapping(
  value: any
): SubmissionMapping | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    typeof value.questionId !== 'string' ||
    !value.questionId
  ) {
    return undefined;
  }

  const mapping: SubmissionMapping = {
    questionId: value.questionId,
  };

  if (
    typeof value.field === 'string' &&
    value.field.trim()
  ) {
    mapping.field = value.field;
  }

  if (
    value.answerMappings &&
    typeof value.answerMappings === 'object' &&
    !Array.isArray(value.answerMappings)
  ) {
    const answerMappings: Record<string, string> = {};

    Object.entries(value.answerMappings).forEach(([answer, label]) => {
      if (typeof label === 'string') {
        answerMappings[answer] = label;
      }
    });

    mapping.answerMappings = answerMappings;
  }

  return mapping;
}

function normalizeSubmissionMappings(
  value: any
): FormDefinition['submissionMappings'] {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const mappings: NonNullable<FormDefinition['submissionMappings']> = {};

  submissionFields.forEach((field) => {
    const mapping = normalizeSubmissionMapping(value[field]);

    if (mapping) {
      mappings[field] = mapping;
    }
  });

  return Object.keys(mappings).length > 0
    ? mappings
    : undefined;
}

export function normalizeDefinition(value: any): FormDefinition {
  if (!value || typeof value !== 'object') {
    return emptyDefinition;
  }

  const usedSubmissionFields = new Set<SubmissionField>();

  const sections = Array.isArray(value.sections)
    ? value.sections.map((section: any) => ({
        id: section.id ?? createId(),
        title: section.title ?? 'Untitled Section',
        description: section.description ?? '',
        condition: normalizeCondition(section.condition),

        questions: Array.isArray(section.questions)
          ? section.questions.map((question: any) => {
              let submissionField = normalizeSubmissionField(
                question.submissionField
              );

              if (
                submissionField &&
                usedSubmissionFields.has(submissionField)
              ) {
                submissionField = undefined;
              }

              if (submissionField) {
                usedSubmissionFields.add(submissionField);
              }

              return {
                id: question.id ?? createId(),
                type: question.type ?? 'short_text',
                label: question.label ?? 'Untitled Question',
                required: question.required ?? false,
                staffOnly: question.staffOnly ?? false,
                options: Array.isArray(question.options)
                  ? question.options
                  : [],
                condition: normalizeCondition(question.condition),
                animalCountSource:
                  question.animalCountSource ?? 'fixed',
                animalCountQuestionId:
                  question.animalCountQuestionId,
                fileAccept:
                  question.fileAccept ??
                  '.pdf,.jpg,.jpeg,.png,.doc,.docx',
                allowMultipleFiles:
                  question.allowMultipleFiles ?? true,

                // Preserve the selected role for People Information blocks.
                peopleRole: normalizePeopleRole(question.peopleRole),

                submissionField,
              };
            })
          : [],
      }))
    : [];

  return {
    schemaVersion: value.schemaVersion ?? 1,
    sections,
    submissionMappings: normalizeSubmissionMappings(
      value.submissionMappings
    ),
  };
}

export function clearInvalidConditions(
  definition: FormDefinition
): FormDefinition {
  const sections = definition.sections.map((section, sectionIndex) => {
    const earlierSectionQuestions = definition.sections
      .slice(0, sectionIndex)
      .flatMap((earlierSection) => earlierSection.questions)
      .filter(canBeBranchingSource);

    const validSectionSources = new Set(
      earlierSectionQuestions.map((question) => question.id)
    );

    const sectionCondition =
      section.condition &&
      !validSectionSources.has(section.condition.questionId)
        ? undefined
        : section.condition;

    const questions = section.questions.map((question, questionIndex) => {
      const earlierQuestions = [
        ...earlierSectionQuestions,
        ...section.questions
          .slice(0, questionIndex)
          .filter(canBeBranchingSource),
      ];

      const validQuestionSources = new Set(
        earlierQuestions.map((item) => item.id)
      );

      return {
        ...question,
        condition:
          question.condition &&
          !validQuestionSources.has(question.condition.questionId)
            ? undefined
            : question.condition,
      };
    });

    return {
      ...section,
      condition: sectionCondition,
      questions,
    };
  });

  return {
    ...definition,
    sections,
  };
}
