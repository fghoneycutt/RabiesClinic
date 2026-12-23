
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Alert,
  Button,
  Card,
  Form,
  Spinner,
} from 'react-bootstrap';

import { api } from '../../../api/api';
import OwnerForm from '../../../components/owner/OwnerForm';
import type { OwnerDraft } from '../../../types/intake';

import ACOwnerForm, {
  type ACOwnerDraft,
} from '../../../components/owner/ACOwnerForm';

import ACAnimalForm, {
  type ACAnimalDraft,
} from '../../../components/animals/ACAnimalForm';

// ======================================================
// TYPES
// ======================================================

interface Condition {
  questionId: string;
  operator: string;
  values?: string[];
  value?: string;
}

interface FormQuestion {
  id: string;
  type: string;
  label?: string;
  description?: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  staffOnly?: boolean;
  condition?: Condition;
  [key: string]: unknown;
}

interface FormSection {
  id: string;
  title?: string;
  description?: string;
  condition?: Condition;
  questions: FormQuestion[];
}

interface BiteReportForm {
  id: number;
  name: string;
  definition: {
    schemaVersion?: number;
    sections: FormSection[];
    submissionMappings?: Record<string, unknown>;
  };
}

// ======================================================
// CONDITIONAL VISIBILITY
// ======================================================

const conditionMatches = (
  condition: Condition | undefined,
  responses: Record<string, unknown>
): boolean => {
  if (!condition) return true;

  const sourceAnswer = responses[condition.questionId];

  if (
    sourceAnswer === undefined ||
    sourceAnswer === null ||
    sourceAnswer === ''
  ) {
    return false;
  }

  const expectedValues = (
    condition.values?.length
      ? condition.values
      : condition.value !== undefined
        ? [condition.value]
        : []
  ).map(value => String(value).trim().toLowerCase());

  if (expectedValues.length === 0) return false;

  const actualValues = (
    Array.isArray(sourceAnswer)
      ? sourceAnswer
      : [sourceAnswer]
  ).map(value => String(value).trim().toLowerCase());

  const matches = actualValues.some(value =>
    expectedValues.includes(value)
  );

  switch (condition.operator) {
    case 'equals':
      return matches;

    case 'not_equals':
      return !matches;

    default:
      return false;
  }
};

// ======================================================
// DEFAULT OWNER AND ANIMAL INFORMATION
// ======================================================

const emptyOwner: OwnerDraft = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  address: '',
  secondary_address: '',
  city: '',
  county: '',
  state: 'NC',
  zip_code: '',
};

const emptyACOwner: ACOwnerDraft = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  address: '',
  secondary_address: '',
  city: '',
  county: '',
  state: 'NC',
  zip_code: '',
  date_of_birth: '',
  gender: '',
  race: '',
};

const emptyACAnimal: ACAnimalDraft = {};

// ======================================================
// COMPONENT
// ======================================================

const NewBiteReport = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'New Bite Report | Animal Control Reports';
  }, []);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState<BiteReportForm | null>(null);

  const [responses, setResponses] = useState<Record<string, unknown>>({});

  const [ownerAnswers, setOwnerAnswers] = useState<
    Record<string, OwnerDraft>
  >({});

  const [acOwnerAnswers, setACOwnerAnswers] = useState<
    Record<string, ACOwnerDraft>
  >({});

  const [acAnimalAnswers, setACAnimalAnswers] = useState<
    Record<string, ACAnimalDraft>
  >({});

  // ====================================================
  // LOAD SAVED FORM
  // ====================================================

  useEffect(() => {
    const loadForm = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await api.get('/forms', {
          params: {
            form_type: 'animal_control_report',
          },
        });

        const data = response.data;

        const forms = Array.isArray(data)
          ? data
          : data.forms || data.data || [];

        const biteReport = forms.find(
          (item: BiteReportForm) =>
            item.name?.trim().toLowerCase() === 'bite report'
        );

        if (!biteReport) {
          setError('The Bite Report form could not be found.');
          return;
        }

        setForm(biteReport);
      } catch (err: any) {
        console.error('Error loading Bite Report form:', err);

        setError(
          err.response?.data?.message ||
          'Unable to load the Bite Report form.'
        );
      } finally {
        setLoading(false);
      }
    };

    loadForm();
  }, []);

  // ====================================================
  // UPDATE ANSWERS
  // ====================================================

  const updateResponse = (questionId: string, value: unknown) => {
    setResponses(previous => ({
      ...previous,
      [questionId]: value,
    }));
  };

  const updateOwner = (
    questionId: string,
    value: React.SetStateAction<OwnerDraft>
  ) => {
    setOwnerAnswers(previous => {
      const currentOwner = previous[questionId] || { ...emptyOwner };

      const updatedOwner =
        typeof value === 'function'
          ? value(currentOwner)
          : value;

      return {
        ...previous,
        [questionId]: updatedOwner,
      };
    });
  };

  const updateACOwner = (
    questionId: string,
    value: React.SetStateAction<ACOwnerDraft>
  ) => {
    setACOwnerAnswers(previous => {
      const currentOwner = previous[questionId] || { ...emptyACOwner };

      const updatedOwner =
        typeof value === 'function'
          ? value(currentOwner)
          : value;

      return {
        ...previous,
        [questionId]: updatedOwner,
      };
    });
  };

  const updateACAnimal = (
    questionId: string,
    field: keyof ACAnimalDraft,
    value: unknown
  ) => {
    setACAnimalAnswers(previous => ({
      ...previous,
      [questionId]: {
        ...(previous[questionId] || { ...emptyACAnimal }),
        [field]: value,
      },
    }));
  };

  // ====================================================
  // RENDER QUESTIONS
  // ====================================================

  const renderQuestion = (question: FormQuestion) => {
    const value = responses[question.id] ?? '';

    switch (question.type) {
      case 'content':
        return (
          <div key={question.id} className="mb-3">
            {question.label && (
              <h5>{question.label}</h5>
            )}

            {question.description && (
              <p className="text-muted mb-0">
                {question.description}
              </p>
            )}
          </div>
        );

      case 'short_text':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            {question.description && (
              <Form.Text className="text-muted d-block mb-1">
                {question.description}
              </Form.Text>
            )}

            <Form.Control
              type="text"
              placeholder={question.placeholder || ''}
              value={String(value)}
              onChange={event =>
                updateResponse(question.id, event.currentTarget.value)
              }
            />
          </Form.Group>
        );

      case 'long_text':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            {question.description && (
              <Form.Text className="text-muted d-block mb-1">
                {question.description}
              </Form.Text>
            )}

            <Form.Control
              as="textarea"
              rows={4}
              placeholder={question.placeholder || ''}
              value={String(value)}
              onChange={event =>
                updateResponse(question.id, event.currentTarget.value)
              }
            />
          </Form.Group>
        );

      case 'number':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            <Form.Control
              type="number"
              value={String(value)}
              onChange={event =>
                updateResponse(
                  question.id,
                  event.currentTarget.value === ''
                    ? ''
                    : Number(event.currentTarget.value)
                )
              }
            />
          </Form.Group>
        );

      case 'date':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            <Form.Control
              type="date"
              value={String(value)}
              onChange={event =>
                updateResponse(question.id, event.currentTarget.value)
              }
            />
          </Form.Group>
        );

      case 'radio':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            {(question.options || []).map(option => (
              <Form.Check
                key={option}
                type="radio"
                name={question.id}
                label={option}
                checked={value === option}
                onChange={() =>
                  updateResponse(question.id, option)
                }
              />
            ))}
          </Form.Group>
        );

      case 'yes_no':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            {['Yes', 'No'].map(option => (
              <Form.Check
                key={option}
                type="radio"
                name={question.id}
                label={option}
                checked={value === option}
                onChange={() =>
                  updateResponse(question.id, option)
                }
              />
            ))}
          </Form.Group>
        );

      case 'checkbox': {
        const selectedValues = Array.isArray(value)
          ? value as string[]
          : [];

        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            {(question.options || []).map(option => (
              <Form.Check
                key={option}
                type="checkbox"
                label={option}
                checked={selectedValues.includes(option)}
                onChange={event => {
                  const updated = event.currentTarget.checked
                    ? [...selectedValues, option]
                    : selectedValues.filter(item => item !== option);

                  updateResponse(question.id, updated);
                }}
              />
            ))}
          </Form.Group>
        );
      }

      case 'dropdown':
        return (
          <Form.Group className="mb-3" key={question.id}>
            <Form.Label>
              {question.label}
              {question.required && (
                <span className="text-danger"> *</span>
              )}
            </Form.Label>

            <Form.Select
              value={String(value)}
              onChange={event =>
                updateResponse(question.id, event.currentTarget.value)
              }
            >
              <option value="">Select an option</option>

              {(question.options || []).map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        );

      case 'owner_information':
        return (
          <div key={question.id} className="mb-4">
            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <OwnerForm
              owner={ownerAnswers[question.id] || { ...emptyOwner }}
              setOwner={value => updateOwner(question.id, value)}
            />
          </div>
        );

      case 'owner_information_ac':
        return (
          <div key={question.id} className="mb-4">
            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <ACOwnerForm
              owner={
                acOwnerAnswers[question.id] || { ...emptyACOwner }
              }
              setOwner={value => updateACOwner(question.id, value)}
            />
          </div>
        );

      case 'animal_information':
        return (
          <div key={question.id} className="mb-3">
            <h5>{question.label}</h5>

            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <Alert variant="warning">
              The animal-information question type has not yet been
              connected to its existing component.
            </Alert>
          </div>
        );

      case 'animal_information_ac':
        return (
          <div key={question.id} className="mb-4">
            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <ACAnimalForm
              animal={
                acAnimalAnswers[question.id] || { ...emptyACAnimal }
              }
              updateAnimal={(field, value) =>
                updateACAnimal(question.id, field, value)
              }
            />
          </div>
        );

      default:
        return (
          <Alert variant="warning" key={question.id}>
            Unsupported question type: {question.type}
          </Alert>
        );
    }
  };

  // ====================================================
  // VALIDATION
  // ====================================================

  const validateReport = (): boolean => {
    if (!form) return false;

    for (const section of form.definition.sections) {
      if (!conditionMatches(section.condition, responses)) {
        continue;
      }

      for (const question of section.questions || []) {
        if (!conditionMatches(question.condition, responses)) {
          continue;
        }

        if (!question.required) continue;

        if (
          question.type === 'content' ||
          question.type === 'owner_information' ||
          question.type === 'owner_information_ac' ||
          question.type === 'animal_information' ||
          question.type === 'animal_information_ac'
        ) {
          continue;
        }

        const answer = responses[question.id];

        if (
          answer === undefined ||
          answer === null ||
          answer === '' ||
          (Array.isArray(answer) && answer.length === 0)
        ) {
          setError(
            `Please complete "${question.label || 'a required question'}".`
          );

          return false;
        }
      }
    }

    return true;
  };

  // ====================================================
  // REMOVE HIDDEN ANSWERS
  // ====================================================

  const getVisibleQuestionIds = (): Set<string> => {
    const visibleIds = new Set<string>();

    if (!form) return visibleIds;

    for (const section of form.definition.sections) {
      if (!conditionMatches(section.condition, responses)) {
        continue;
      }

      for (const question of section.questions || []) {
        if (conditionMatches(question.condition, responses)) {
          visibleIds.add(question.id);
        }
      }
    }

    return visibleIds;
  };

  // ====================================================
  // SUBMIT
  // ====================================================

  const submitReport = async () => {
    if (!form) return;

    setError('');

    if (!validateReport()) return;

    try {
      setSubmitting(true);

      const visibleQuestionIds = getVisibleQuestionIds();

      const filterAnswers = <T extends Record<string, unknown>>(
        answers: T
      ): Partial<T> => {
        return Object.fromEntries(
          Object.entries(answers).filter(([questionId]) =>
            visibleQuestionIds.has(questionId)
          )
        ) as Partial<T>;
      };

      const finalResponses = {
        ...filterAnswers(responses),
        ...filterAnswers(ownerAnswers as Record<string, unknown>),
        ...filterAnswers(acOwnerAnswers as Record<string, unknown>),
        ...filterAnswers(acAnimalAnswers as Record<string, unknown>),
      };

      await api.post(
        `/forms/${form.id}/animal-control-report/submit`,
        {
          responses: finalResponses,
        }
      );

      navigate('/animal-control-reports/bite-reports');
    } catch (err: any) {
      console.error('Error submitting Bite Report:', err);

      setError(
        err.response?.data?.message ||
        'Unable to submit the Bite Report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ====================================================
  // PAGE
  // ====================================================

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
        <p className="mt-2">Loading Bite Report...</p>
      </div>
    );
  }

  if (!form) {
    return (
      <Alert variant="danger">
        {error || 'Bite Report form not found.'}
      </Alert>
    );
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>{form.name}</h2>

        <Button
          variant="outline-secondary"
          onClick={() => navigate(-1)}
        >
          Cancel
        </Button>
      </div>

      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {form.definition.sections.map((section, index) => {
        if (!conditionMatches(section.condition, responses)) {
          return null;
        }

        const visibleQuestions = (section.questions || []).filter(
          question => conditionMatches(question.condition, responses)
        );

        if (visibleQuestions.length === 0) {
          return null;
        }

        return (
          <Card className="mb-4" key={section.id}>
            <Card.Header>
              <h4 className="mb-0">
                {section.title || `Section ${index + 1}`}
              </h4>
            </Card.Header>

            <Card.Body>
              {section.description && (
                <p className="text-muted">
                  {section.description}
                </p>
              )}

              {visibleQuestions.map(renderQuestion)}
            </Card.Body>
          </Card>
        );
      })}

      <div className="d-flex justify-content-end gap-2 mb-5">
        <Button
          variant="secondary"
          disabled={submitting}
          onClick={() => navigate(-1)}
        >
          Cancel
        </Button>

        <Button
          variant="primary"
          disabled={submitting}
          onClick={submitReport}
        >
          {submitting ? (
            <>
              <Spinner size="sm" className="me-2" />
              Submitting...
            </>
          ) : (
            'Submit Report'
          )}
        </Button>
      </div>
    </div>
  );
};

export default NewBiteReport;