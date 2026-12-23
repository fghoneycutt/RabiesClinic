
import { useEffect, useState, type DragEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Row,
  Spinner,
} from 'react-bootstrap';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUp,
  faCircleInfo,
  faList,
  faPlus,
  faSave,
} from '@fortawesome/free-solid-svg-icons';

import { api } from '../../../api/api';

import SectionEditor from './SectionEditor';

import {
  animalInformationFields,
  emptyDefinition,
  getDefaultOptions,
  isSpecialBlock,
  ownerInformationFields,
  submissionFields,
} from './formBuilder.constants';

import {
  canBeBranchingSource,
  clearInvalidConditions,
  createId,
  normalizeDefinition,
} from './formBuilder.utils';

import type {
  FormDefinition,
  FormRecord,
  Question,
  QuestionGroup,
  QuestionType,
  Section,
  SubmissionField,
  SubmissionMapping,
  SubmissionMappings,
} from './formBuilder.types';

import type { QuestionMappingOption } from './QuestionEditor';

const MAPPING_SOURCE_SEPARATOR = '|||';

const getMappingSourceKey = (
  source: Pick<SubmissionMapping, 'questionId' | 'field'>
) =>
  `${source.questionId}${MAPPING_SOURCE_SEPARATOR}${source.field ?? ''}`;

const normalizeFormDefinition = (
  rawDefinition: FormDefinition | undefined
): FormDefinition => {
  const normalized = normalizeDefinition(rawDefinition);

  const existingMappings = normalized.submissionMappings ?? {};

  // Migrate the previous question-level Surrender Type assignment.
  const legacySurrenderQuestion = normalized.sections
    .flatMap((section) => section.questions)
    .find(
      (question) =>
        question.submissionField === 'surrender_type'
    );

  const submissionMappings: SubmissionMappings = {
    ...existingMappings,
  };

  if (
    !submissionMappings.surrender_type &&
    legacySurrenderQuestion
  ) {
    submissionMappings.surrender_type = {
      questionId: legacySurrenderQuestion.id,
    };
  }

  return {
    ...normalized,
    submissionMappings,
  };
};

const scalarQuestionTypes: QuestionType[] = [
  'short_text',
  'long_text',
  'number',
  'radio',
  'checkbox',
  'dropdown',
  'yes_no',
  'date',
];

export default function FormBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('');

  const [definition, setDefinition] =
    useState<FormDefinition>(emptyDefinition);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  const [draggedSectionId, setDraggedSectionId] =
    useState<string | null>(null);

  const [draggedQuestionId, setDraggedQuestionId] =
    useState<string | null>(null);

  const [collapsedSections, setCollapsedSections] =
    useState<Set<string>>(new Set());

  const [collapsedQuestions, setCollapsedQuestions] =
    useState<Set<string>>(new Set());

  useEffect(() => {
    document.title = 'Edit Form';
  }, []);

  useEffect(() => {
    const fetchForm = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await api.get(`/forms/${id}`);
        const form: FormRecord = response.data.form ?? response.data;

        setFormName(form.name ?? 'Application');
        setFormType(form.form_type ?? '');
        setDefinition(normalizeFormDefinition(form.definition));
      } catch (err) {
        console.error(err);
        setError('Unable to load this form.');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchForm();
    } else {
      setLoading(false);
      setError('A form ID was not provided.');
    }
  }, [id]);

  // --------------------------------------------------
  // COLLAPSING
  // --------------------------------------------------

  const toggleSection = (sectionId: string) => {
    setCollapsedSections((previous) => {
      const next = new Set(previous);

      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }

      return next;
    });
  };

  const toggleQuestion = (questionId: string) => {
    setCollapsedQuestions((previous) => {
      const next = new Set(previous);

      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }

      return next;
    });
  };

  // --------------------------------------------------
  // SECTION OPERATIONS
  // --------------------------------------------------

  const addSection = () => {
    const newSection: Section = {
      id: createId(),
      title: 'New Section',
      description: '',
      questions: [],
    };

    setDefinition((previous) => ({
      ...previous,
      sections: [...previous.sections, newSection],
    }));

    setSaveMessage('');
  };

  const updateSection = (
    sectionId: string,
    changes: Partial<Section>
  ) => {
    setDefinition((previous) => ({
      ...previous,
      sections: previous.sections.map((section) =>
        section.id === sectionId
          ? { ...section, ...changes }
          : section
      ),
    }));

    setSaveMessage('');
  };

  const moveSection = (
    sectionIndex: number,
    direction: -1 | 1
  ) => {
    setDefinition((previous) => {
      const destination = sectionIndex + direction;

      if (
        destination < 0 ||
        destination >= previous.sections.length
      ) {
        return previous;
      }

      const sections = [...previous.sections];

      [sections[sectionIndex], sections[destination]] = [
        sections[destination],
        sections[sectionIndex],
      ];

      return clearInvalidConditions({
        ...previous,
        sections,
      });
    });

    setSaveMessage(
      'Section order updated. Any branching rules that were no longer valid were cleared.'
    );
  };

  const deleteSection = (sectionId: string) => {
    const section = definition.sections.find(
      (item) => item.id === sectionId
    );

    if (
      !window.confirm(
        `Delete "${section?.title ?? 'this section'}" and all of its questions?`
      )
    ) {
      return;
    }

    const deletedQuestionIds = new Set(
      section?.questions.map((question) => question.id) ?? []
    );

    setDefinition((previous) => {
      const nextMappings = {
        ...(previous.submissionMappings ?? {}),
      };

      Object.entries(nextMappings).forEach(([field, mapping]) => {
        if (
          mapping &&
          deletedQuestionIds.has(mapping.questionId)
        ) {
          delete nextMappings[field as SubmissionField];
        }
      });

      const next: FormDefinition = {
        ...previous,
        sections: previous.sections.filter(
          (item) => item.id !== sectionId
        ),
        submissionMappings: nextMappings,
      };

      return clearInvalidConditions(next);
    });

    setCollapsedSections((previous) => {
      const next = new Set(previous);
      next.delete(sectionId);
      return next;
    });

    setCollapsedQuestions((previous) => {
      const next = new Set(previous);

      section?.questions.forEach((question) => {
        next.delete(question.id);
      });

      return next;
    });

    setSaveMessage('');
  };

  // --------------------------------------------------
  // QUESTION OPERATIONS
  // --------------------------------------------------

  const addQuestion = (sectionId: string) => {
    const newQuestion: Question = {
      id: createId(),
      type: 'short_text',
      label: 'New Question',
      required: true,
      staffOnly: false,
      options: [],
    };

    setDefinition((previous) => ({
      ...previous,
      sections: previous.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              questions: [...section.questions, newQuestion],
            }
          : section
      ),
    }));

    setCollapsedQuestions((previous) => {
      const next = new Set(previous);
      next.delete(newQuestion.id);
      return next;
    });

    setSaveMessage('');
  };

  const updateQuestion = (
    sectionId: string,
    questionId: string,
    changes: Partial<Question>
  ) => {
    setDefinition((previous) => {
      const nextSections = previous.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              questions: section.questions.map((question) =>
                question.id === questionId
                  ? { ...question, ...changes }
                  : question
              ),
            }
          : section
      );

      const nextMappings = {
        ...(previous.submissionMappings ?? {}),
      };

      // A staff-only question should not supply public submission data.
      if (changes.staffOnly === true) {
        Object.entries(nextMappings).forEach(([field, mapping]) => {
          if (mapping?.questionId === questionId) {
            delete nextMappings[field as SubmissionField];
          }
        });
      }

      return {
        ...previous,
        sections: nextSections,
        submissionMappings: nextMappings,
      };
    });

    setSaveMessage('');
  };

  const changeQuestionType = (
    sectionId: string,
    question: Question,
    type: QuestionType
  ) => {
    setDefinition((previous) => {
      const nextMappings = {
        ...(previous.submissionMappings ?? {}),
      };

      // A type change can change the meaning or structure of a source.
      // Require the administrator to configure the new source again.
      Object.entries(nextMappings).forEach(([field, mapping]) => {
        if (mapping?.questionId === question.id) {
          delete nextMappings[field as SubmissionField];
        }
      });

      const nextSections = previous.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              questions: section.questions.map((item) =>
                item.id === question.id
                  ? {
                      ...item,
                      type,
                      options: getDefaultOptions(type),
                      required:
                        type === 'content' || isSpecialBlock(type)
                          ? false
                          : item.required,
                      staffOnly: isSpecialBlock(type)
                        ? false
                        : item.staffOnly,
                      condition: canBeBranchingSource({
                        ...item,
                        type,
                      })
                        ? item.condition
                        : undefined,
                    }
                  : item
              ),
            }
          : section
      );

      return {
        ...previous,
        sections: nextSections,
        submissionMappings: nextMappings,
      };
    });

    setSaveMessage('');
  };

  const moveQuestion = (
    sectionId: string,
    questionIndex: number,
    direction: -1 | 1
  ) => {
    setDefinition((previous) => {
      const sections = previous.sections.map((section) => {
        if (section.id !== sectionId) {
          return section;
        }

        const destination = questionIndex + direction;

        if (
          destination < 0 ||
          destination >= section.questions.length
        ) {
          return section;
        }

        const questions = [...section.questions];

        [questions[questionIndex], questions[destination]] = [
          questions[destination],
          questions[questionIndex],
        ];

        return {
          ...section,
          questions,
        };
      });

      return clearInvalidConditions({
        ...previous,
        sections,
      });
    });

    setSaveMessage(
      'Question order updated. Any branching rules that were no longer valid were cleared.'
    );
  };

  const deleteQuestion = (questionId: string) => {
    setDefinition((previous) => {
      const nextMappings = {
        ...(previous.submissionMappings ?? {}),
      };

      Object.entries(nextMappings).forEach(([field, mapping]) => {
        if (mapping?.questionId === questionId) {
          delete nextMappings[field as SubmissionField];
        }
      });

      const next: FormDefinition = {
        ...previous,
        sections: previous.sections.map((section) => ({
          ...section,
          questions: section.questions.filter(
            (question) => question.id !== questionId
          ),
        })),
        submissionMappings: nextMappings,
      };

      return clearInvalidConditions(next);
    });

    setCollapsedQuestions((previous) => {
      const next = new Set(previous);
      next.delete(questionId);
      return next;
    });

    setSaveMessage('');
  };

  // --------------------------------------------------
  // SUBMISSION DATA MAPPING
  // --------------------------------------------------

  const getMappingOptions = (
    question: Question
  ): QuestionMappingOption[] => {
    if (question.staffOnly) return [];

    const applicableFields = submissionFields.filter((field) =>
      field.formTypes.includes(formType)
    );

    let possibleOptions: QuestionMappingOption[] = [];

    if (question.type === 'owner_information') {
      const ownerFieldBySubmissionField: Partial<
        Record<SubmissionField, string>
      > = {
        owner_name: 'full_name',
        owner_email: 'email',
        owner_phone: 'phone',
      };

      possibleOptions = applicableFields
        .filter((field) => ownerFieldBySubmissionField[field.value])
        .map((field) => {
          const sourceField = ownerFieldBySubmissionField[field.value]!;
          const fieldDefinition = ownerInformationFields.find(
            (item) => item.value === sourceField
          );

          return {
            value: field.value,
            label: field.label,
            description: `Use the ${fieldDefinition?.label ?? field.label} from this Owner Information block.`,
            sourceField,
          };
        });
    } else if (question.type === 'animal_information') {
      const animalFieldBySubmissionField: Partial<
        Record<SubmissionField, string>
      > = {
        species: 'species',
        animal_name: 'name',
      };

      possibleOptions = applicableFields
        .filter((field) => animalFieldBySubmissionField[field.value])
        .map((field) => {
          const sourceField = animalFieldBySubmissionField[field.value]!;
          const fieldDefinition = animalInformationFields.find(
            (item) => item.value === sourceField
          );

          return {
            value: field.value,
            label: field.label,
            description: `Use ${fieldDefinition?.label ?? field.label} from this Animal Information block.`,
            sourceField,
          };
        });
    } else if (question.type === 'owner_information_ac') {
      possibleOptions = applicableFields.filter((field) =>
        ['bite_victim', 'bite_owner'].includes(field.value)
      );
    } else if (question.type === 'animal_information_ac') {
      possibleOptions = applicableFields.filter(
        (field) => field.value === 'bite_animal'
      );
    } else if (scalarQuestionTypes.includes(question.type)) {
      possibleOptions = applicableFields.filter(
        (field) =>
          !['bite_victim', 'bite_owner', 'bite_animal'].includes(field.value)
      );
    }

    const currentMappings = definition.submissionMappings ?? {};

    return possibleOptions.map((option) => {
      const source: SubmissionMapping = {
        questionId: question.id,
        ...(option.sourceField
          ? { field: option.sourceField }
          : {}),
      };

      const sourceKey = getMappingSourceKey(source);

      const usedByAnotherField = Object.entries(currentMappings).some(
        ([otherField, mapping]) =>
          otherField !== option.value &&
          mapping &&
          getMappingSourceKey(mapping) === sourceKey
      );

      // Ordinary questions can supply only one standardized field.
      // Special blocks can supply multiple distinct internal fields.
      const alreadyUsedByThisQuestion =
        !isSpecialBlock(question.type) &&
        Object.entries(currentMappings).some(
          ([otherField, mapping]) =>
            otherField !== option.value &&
            mapping?.questionId === question.id
        );

      const isAlreadyMappedHere =
        currentMappings[option.value]?.questionId === question.id &&
        (currentMappings[option.value]?.field ?? '') ===
          (option.sourceField ?? '');

      return {
        ...option,
        disabled:
          !isAlreadyMappedHere &&
          (usedByAnotherField || alreadyUsedByThisQuestion),
      };
    });
  };

  const setSubmissionMapping = (
    questionId: string,
    field: SubmissionField,
    sourceField: string | undefined,
    checked: boolean
  ) => {
    setDefinition((previous) => {
      const nextMappings: SubmissionMappings = {
        ...(previous.submissionMappings ?? {}),
      };

      const currentMapping = nextMappings[field];

      if (!checked) {
        if (
          currentMapping?.questionId === questionId &&
          (currentMapping.field ?? '') === (sourceField ?? '')
        ) {
          delete nextMappings[field];
        }

        return {
          ...previous,
          submissionMappings: nextMappings,
        };
      }

      const sourceKey = getMappingSourceKey({
        questionId,
        field: sourceField,
      });

      const question = previous.sections
        .flatMap((section) => section.questions)
        .find((item) => item.id === questionId);

      if (!question || question.staffOnly) {
        return previous;
      }

      // Prevent a source from supplying two standardized fields.
      Object.entries(nextMappings).forEach(([otherField, mapping]) => {
        if (
          otherField !== field &&
          mapping &&
          getMappingSourceKey(mapping) === sourceKey
        ) {
          delete nextMappings[otherField as SubmissionField];
        }
      });

      // An ordinary question can provide only one standardized field.
      // Owner/Animal blocks can provide multiple different internal fields.
      if (!isSpecialBlock(question.type)) {
        Object.entries(nextMappings).forEach(([otherField, mapping]) => {
          if (
            otherField !== field &&
            mapping?.questionId === questionId
          ) {
            delete nextMappings[otherField as SubmissionField];
          }
        });
      }

      const existingAnswerMappings =
        currentMapping?.questionId === questionId &&
        (currentMapping.field ?? '') === (sourceField ?? '')
          ? currentMapping.answerMappings
          : undefined;

      nextMappings[field] = {
        questionId,
        ...(sourceField ? { field: sourceField } : {}),
        ...(existingAnswerMappings
          ? { answerMappings: existingAnswerMappings }
          : {}),
      };

      return {
        ...previous,
        submissionMappings: nextMappings,
      };
    });

    setSaveMessage('');
  };

  const updateAnswerDisplay = (
    field: SubmissionField,
    originalAnswer: string,
    displayValue: string
  ) => {
    setDefinition((previous) => {
      const currentMapping =
        previous.submissionMappings?.[field];

      if (!currentMapping) return previous;

      const nextMappings: SubmissionMappings = {
        ...(previous.submissionMappings ?? {}),
        [field]: {
          ...currentMapping,
          answerMappings: {
            ...(currentMapping.answerMappings ?? {}),
            [originalAnswer]: displayValue,
          },
        },
      };

      return {
        ...previous,
        submissionMappings: nextMappings,
      };
    });

    setSaveMessage('');
  };

  // --------------------------------------------------
  // BRANCHING QUESTION LOOKUPS
  // --------------------------------------------------

  const getPreviousQuestionGroups = (
    sectionIndex: number,
    questionIndex?: number
  ): QuestionGroup[] => {
    const groups: QuestionGroup[] = [];

    definition.sections.forEach((section, currentSectionIndex) => {
      if (currentSectionIndex > sectionIndex) {
        return;
      }

      const questionsToInclude =
        currentSectionIndex === sectionIndex &&
        questionIndex !== undefined
          ? section.questions.slice(0, questionIndex)
          : currentSectionIndex === sectionIndex
            ? []
            : section.questions;

      const availableQuestions = questionsToInclude.filter(
        canBeBranchingSource
      );

      if (availableQuestions.length > 0) {
        groups.push({
          sectionId: section.id,
          sectionTitle: section.title || 'Untitled Section',
          questions: availableQuestions,
        });
      }
    });

    return groups;
  };

  const getPreviousQuestions = (
    sectionIndex: number,
    questionIndex?: number
  ): Question[] =>
    getPreviousQuestionGroups(
      sectionIndex,
      questionIndex
    ).flatMap((group) => group.questions);

  // --------------------------------------------------
  // SECTION DRAG AND DROP
  // --------------------------------------------------

  const handleSectionDragStart = (
    event: DragEvent<HTMLButtonElement>,
    sectionId: string
  ) => {
    setDraggedSectionId(sectionId);

    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', sectionId);
  };

  const handleSectionDrop = (
    event: DragEvent<HTMLElement>,
    targetSectionId: string
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const sourceSectionId =
      draggedSectionId ||
      event.dataTransfer.getData('text/plain');

    if (
      !sourceSectionId ||
      sourceSectionId === targetSectionId
    ) {
      setDraggedSectionId(null);
      return;
    }

    const targetRect = event.currentTarget.getBoundingClientRect();

    const dropAfterTarget =
      event.clientY > targetRect.top + targetRect.height / 2;

    setDefinition((previous) => {
      const sections = [...previous.sections];

      const sourceIndex = sections.findIndex(
        (section) => section.id === sourceSectionId
      );

      const targetIndex = sections.findIndex(
        (section) => section.id === targetSectionId
      );

      if (sourceIndex < 0 || targetIndex < 0) {
        return previous;
      }

      const [movedSection] = sections.splice(sourceIndex, 1);

      let insertionIndex =
        targetIndex + (dropAfterTarget ? 1 : 0);

      if (sourceIndex < targetIndex) {
        insertionIndex -= 1;
      }

      sections.splice(insertionIndex, 0, movedSection);

      return clearInvalidConditions({
        ...previous,
        sections,
      });
    });

    setDraggedSectionId(null);

    setSaveMessage(
      'Section order updated. Any branching rules that were no longer valid were cleared.'
    );
  };

  // --------------------------------------------------
  // QUESTION DRAG AND DROP
  // --------------------------------------------------

  const handleQuestionDragStart = (
    event: DragEvent<HTMLButtonElement>,
    sectionId: string,
    questionId: string
  ) => {
    const dragValue = `${sectionId}::${questionId}`;

    setDraggedQuestionId(dragValue);

    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragValue);
  };

  const handleQuestionDrop = (
    event: DragEvent<HTMLElement>,
    targetSectionId: string,
    targetQuestionId: string
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const dragValue =
      draggedQuestionId ||
      event.dataTransfer.getData('text/plain');

    const [sourceSectionId, sourceQuestionId] =
      dragValue.split('::');

    // Questions can only be reordered within their own section.
    if (
      !sourceSectionId ||
      !sourceQuestionId ||
      sourceSectionId !== targetSectionId ||
      sourceQuestionId === targetQuestionId
    ) {
      setDraggedQuestionId(null);
      return;
    }

    const targetRect = event.currentTarget.getBoundingClientRect();

    const dropAfterTarget =
      event.clientY > targetRect.top + targetRect.height / 2;

    setDefinition((previous) => {
      const sections = previous.sections.map((section) => {
        if (section.id !== targetSectionId) {
          return section;
        }

        const questions = [...section.questions];

        const sourceIndex = questions.findIndex(
          (question) => question.id === sourceQuestionId
        );

        const targetIndex = questions.findIndex(
          (question) => question.id === targetQuestionId
        );

        if (sourceIndex < 0 || targetIndex < 0) {
          return section;
        }

        const [movedQuestion] = questions.splice(sourceIndex, 1);

        let insertionIndex =
          targetIndex + (dropAfterTarget ? 1 : 0);

        if (sourceIndex < targetIndex) {
          insertionIndex -= 1;
        }

        questions.splice(insertionIndex, 0, movedQuestion);

        return {
          ...section,
          questions,
        };
      });

      return clearInvalidConditions({
        ...previous,
        sections,
      });
    });

    setDraggedQuestionId(null);

    setSaveMessage(
      'Question order updated. Any branching rules that were no longer valid were cleared.'
    );
  };

  // --------------------------------------------------
  // SAVE
  // --------------------------------------------------

  const saveForm = async () => {
    if (!id) {
      setError('Unable to save because the form ID is missing.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSaveMessage('');

      await api.put(`/forms/${id}`, { definition });

      setSaveMessage('Form saved successfully.');
    } catch (err) {
      console.error(err);
      setError('Unable to save the form. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const SaveButton = ({ block = false }: { block?: boolean }) => (
    <Button
      variant="primary"
      className={block ? 'w-100' : ''}
      onClick={saveForm}
      disabled={saving}
    >
      <FontAwesomeIcon icon={faSave} className="me-2" />
      {saving ? 'Saving...' : 'Save Form'}
    </Button>
  );

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" />
        <p className="text-muted mt-2">
          Loading form builder...
        </p>
      </Container>
    );
  }

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  const questionCount = definition.sections.reduce(
    (total, section) => total + section.questions.length,
    0
  );

  const configuredMappingCount = Object.values(
    definition.submissionMappings ?? {}
  ).filter(Boolean).length;

  return (
    <Container fluid className="py-4">
      <Row className="align-items-center mb-4 g-3">
        <Col>
          <h2 className="mb-1">{formName}</h2>

          <p className="text-muted mb-0">
            Build and organize this application. Drag sections and
            elements using the grip handles, or use the arrow buttons.
          </p>
        </Col>

        <Col xs="auto">
          <Button
            variant="outline-secondary"
            className="me-2"
            onClick={() => navigate(-1)}
          >
            <FontAwesomeIcon
              icon={faArrowUp}
              rotation={270}
              className="me-2"
            />
            Back
          </Button>

          <SaveButton />
        </Col>
      </Row>

      {error && <Alert variant="danger">{error}</Alert>}

      {saveMessage && (
        <Alert variant="success">{saveMessage}</Alert>
      )}

      <Row className="g-4">
        <Col xs={12} lg={3} xl={2}>
          <Card className="mb-3">
            <Card.Header>
              <FontAwesomeIcon icon={faList} className="me-2" />
              <strong>Form Elements</strong>
            </Card.Header>

            <Card.Body>
              <Button
                variant="outline-primary"
                className="w-100 mb-2"
                onClick={addSection}
              >
                <FontAwesomeIcon icon={faPlus} className="me-2" />
                Add Section
              </Button>

              <p className="text-muted small mb-0 mt-2">
                Sections organize related questions into logical parts
                of the application.
              </p>
            </Card.Body>
          </Card>

          <Card className="mb-3">
            <Card.Header>
              <FontAwesomeIcon
                icon={faCircleInfo}
                className="me-2"
              />
              <strong>Form Overview</strong>
            </Card.Header>

            <Card.Body>
              <div className="mb-2">
                <strong>{definition.sections.length}</strong>
                <span className="text-muted ms-1">sections</span>
              </div>

              <div>
                <strong>{questionCount}</strong>
                <span className="text-muted ms-1">questions</span>
              </div>

              <div className="mt-2">
                <strong>{configuredMappingCount}</strong>
                <span className="text-muted ms-1">
                  submission fields configured
                </span>
              </div>

              <div className="small text-muted mt-3">
                Changes are saved when you click Save Form.
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col xs={12} lg={9} xl={10}>
          {definition.sections.length === 0 ? (
            <Card>
              <Card.Body className="text-center py-5">
                <FontAwesomeIcon
                  icon={faList}
                  size="2x"
                  className="text-muted mb-3"
                />

                <h4>Your application is empty</h4>

                <p className="text-muted">
                  Start by creating a section. You can then add
                  questions and branching rules directly inside it.
                </p>

                <Button onClick={addSection}>
                  <FontAwesomeIcon icon={faPlus} className="me-2" />
                  Add First Section
                </Button>
              </Card.Body>
            </Card>
          ) : (
            definition.sections.map((section, sectionIndex) => (
              <SectionEditor
                formType={formType}
                key={section.id}
                section={section}
                sectionIndex={sectionIndex}
                sectionCount={definition.sections.length}
                collapsed={collapsedSections.has(section.id)}
                dragged={draggedSectionId === section.id}
                collapsedQuestions={collapsedQuestions}
                draggedQuestionId={draggedQuestionId}
                submissionMappings={
                  definition.submissionMappings ?? {}
                }
                getMappingOptions={getMappingOptions}
                onSetSubmissionMapping={setSubmissionMapping}
                onUpdateAnswerDisplay={updateAnswerDisplay}
                getPreviousQuestionGroups={getPreviousQuestionGroups}
                getPreviousQuestions={getPreviousQuestions}
                onToggle={() => toggleSection(section.id)}
                onUpdate={(changes) =>
                  updateSection(section.id, changes)
                }
                onMove={(direction) =>
                  moveSection(sectionIndex, direction)
                }
                onDelete={() => deleteSection(section.id)}
                onAddQuestion={() => addQuestion(section.id)}
                onToggleQuestion={toggleQuestion}
                onUpdateQuestion={(questionId, changes) =>
                  updateQuestion(section.id, questionId, changes)
                }
                onChangeQuestionType={(question, type) =>
                  changeQuestionType(section.id, question, type)
                }
                onMoveQuestion={(questionIndex, direction) =>
                  moveQuestion(section.id, questionIndex, direction)
                }
                onDeleteQuestion={deleteQuestion}
                onSectionDragStart={(event) =>
                  handleSectionDragStart(event, section.id)
                }
                onSectionDragEnd={() => setDraggedSectionId(null)}
                onSectionDragOver={(event) => {
                  if (draggedSectionId) {
                    event.preventDefault();
                  }
                }}
                onSectionDrop={(event) =>
                  handleSectionDrop(event, section.id)
                }
                onQuestionDragStart={(event, questionId) =>
                  handleQuestionDragStart(
                    event,
                    section.id,
                    questionId
                  )
                }
                onQuestionDragEnd={() =>
                  setDraggedQuestionId(null)
                }
                onQuestionDragOver={(event) => {
                  if (draggedQuestionId) {
                    event.preventDefault();
                  }
                }}
                onQuestionDrop={(event, questionId) =>
                  handleQuestionDrop(
                    event,
                    section.id,
                    questionId
                  )
                }
              />
            ))
          )}

          {definition.sections.length > 0 && (
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 py-3">
              <Button
                variant="outline-primary"
                onClick={addSection}
              >
                <FontAwesomeIcon icon={faPlus} className="me-2" />
                Add Another Section
              </Button>

              <SaveButton />
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
}