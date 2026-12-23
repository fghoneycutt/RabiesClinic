import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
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

import html2pdf from 'html2pdf.js';

import '../../Forms/SurrenderForms/SurrenderSubmissionReview.css';
import './ReviewBiteReport.css';
import { buildBiteReportPdf } from './biteReportPdf';

// ======================================================
// TYPES
// ======================================================

interface Condition {
  questionId: string;
  operator?: 'equals' | 'not_equals';
  values?: string[];
  value?: string;
}

interface ReportQuestion {
  id: string;
  type: string;
  label?: string;
  description?: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  staffOnly?: boolean;
  condition?: Condition;
}

interface ReportSection {
  id: string;
  title?: string;
  description?: string;
  condition?: Condition;
  questions: ReportQuestion[];
}

interface FormDefinition {
  schemaVersion?: number;
  sections: ReportSection[];
  submissionMappings?: Record<string, { questionId: string }>;
}

interface SubmissionFile {
  id: number | string;
  question_id: string;
  original_name: string;
  mime_type?: string;
  size_bytes?: number;
  download_url?: string;
}

interface BiteReportSubmission {
  id: number | string;
  form_id: number;
  form_name?: string;
  submitted_at?: string;
  updated_at?: string;
  responses: Record<string, any>;
  files?: SubmissionFile[];
  form_definition?: FormDefinition;
}

// ======================================================
// LAYOUT CONFIGURATION
// ======================================================

// These question types receive the entire row.
// All other question types use two columns when space
// permits.

const FULL_WIDTH_QUESTION_TYPES = new Set([
  'long_text',
  'owner_information',
  'owner_information_ac',
  'animal_information',
  'animal_information_ac',
  'file_upload',
  'signature',
  'content',
]);

// ======================================================
// HELPERS
// ======================================================

const isEmpty = (value: any): boolean => {
  if (value === null || value === undefined || value === '') {
    return true;
  }

  if (Array.isArray(value)) {
    return value.length === 0 || value.every(isEmpty);
  }

  if (typeof value === 'object') {
    return Object.values(value).every(isEmpty);
  }

  return false;
};

const conditionsMatch = (
  condition: Condition | undefined,
  responses: Record<string, any>
): boolean => {
  if (!condition) return true;

  const answer = responses[condition.questionId];

  if (isEmpty(answer)) return false;

  const conditionValues = Array.isArray(condition.values)
    ? condition.values
    : condition.value !== undefined
      ? [condition.value]
      : [];

  if (conditionValues.length === 0) return false;

  const expected = conditionValues.map(value =>
    String(value).trim().toLowerCase()
  );

  const actual = (Array.isArray(answer) ? answer : [answer]).map(value =>
    String(value).trim().toLowerCase()
  );

  const matches = actual.some(value => expected.includes(value));

  return condition.operator === 'not_equals'
    ? !matches
    : matches;
};

const formatDate = (value?: string) => {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const humanize = (value: string) =>
  value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());

const formatScalar = (value: any): string => {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (Array.isArray(value)) {
    return value.map(formatScalar).filter(Boolean).join(', ');
  }

  if (typeof value === 'object') {
    return Object.entries(value)
      .filter(([, nestedValue]) => !isEmpty(nestedValue))
      .map(([key, nestedValue]) =>
        `${humanize(key)}: ${formatScalar(nestedValue)}`
      )
      .join('\n');
  }

  return String(value);
};

// ======================================================
// DEFAULT VALUES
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

const ReviewBiteReport = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [submission, setSubmission] =
    useState<BiteReportSubmission | null>(null);

  const [responses, setResponses] =
    useState<Record<string, any>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // ====================================================
  // LOAD SUBMISSION
  // ====================================================

  useEffect(() => {
    const loadSubmission = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await api.get(
          `/forms/submissions/${id}`
        );

        const fetchedSubmission =
          response.data.submission ?? response.data;

        setSubmission(fetchedSubmission);

        const savedResponses =
          fetchedSubmission.responses ?? {};

        setResponses(savedResponses);
      } catch (err: any) {
        console.error('Failed to load Bite Report:', err);

        setError(
          err.response?.data?.message ||
          'Unable to load this Bite Report.'
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      loadSubmission();
    }
  }, [id]);

  // ====================================================
  // PAGE TITLE
  // ====================================================

  useEffect(() => {
    if (!submission) return;

    document.title =
      `${submission.form_name || 'Bite Report'} | Animal Control Reports`;

    return () => {
      document.title = 'ShelterHelper';
    };
  }, [submission]);

  // ====================================================
  // RESPONSE UPDATES
  // ====================================================

  const updateResponse = (
    questionId: string,
    value: unknown
  ) => {
    setResponses(previous => ({
      ...previous,
      [questionId]: value,
    }));

    setSuccessMessage('');
    setSaveError('');
  };

  const updateOwner = (
    questionId: string,
    value: React.SetStateAction<OwnerDraft>
  ) => {
    setResponses(previous => {
      const currentOwner =
        previous[questionId] || { ...emptyOwner };

      const updatedOwner =
        typeof value === 'function'
          ? value(currentOwner)
          : value;

      return {
        ...previous,
        [questionId]: updatedOwner,
      };
    });

    setSuccessMessage('');
    setSaveError('');
  };

  const updateACOwner = (
    questionId: string,
    value: React.SetStateAction<ACOwnerDraft>
  ) => {
    setResponses(previous => {
      const currentOwner =
        previous[questionId] || { ...emptyACOwner };

      const updatedOwner =
        typeof value === 'function'
          ? value(currentOwner)
          : value;

      return {
        ...previous,
        [questionId]: updatedOwner,
      };
    });

    setSuccessMessage('');
    setSaveError('');
  };

  const updateACAnimal = (
    questionId: string,
    field: keyof ACAnimalDraft,
    value: unknown
  ) => {
    setResponses(previous => ({
      ...previous,
      [questionId]: {
        ...(previous[questionId] || { ...emptyACAnimal }),
        [field]: value,
      },
    }));

    setSuccessMessage('');
    setSaveError('');
  };

  // ====================================================
  // CHANGE DETECTION
  // ====================================================

  const hasChanges = useMemo(() => {
    if (!submission) return false;

    return (
      JSON.stringify(responses) !==
      JSON.stringify(submission.responses ?? {})
    );
  }, [responses, submission]);

  // ====================================================
  // VISIBLE SECTIONS AND QUESTIONS
  // ====================================================

  const visibleSections = useMemo(() => {
    if (!submission?.form_definition?.sections) {
      return [];
    }

    return submission.form_definition.sections
      .filter(section =>
        conditionsMatch(section.condition, responses)
      )
      .map(section => ({
        ...section,
        questions: (section.questions ?? []).filter(question => {
          if (question.staffOnly) return false;

          return conditionsMatch(
            question.condition,
            responses
          );
        }),
      }))
      .filter(section => section.questions.length > 0);
  }, [submission, responses]);

  // ====================================================
  // RENDER QUESTION
  // ====================================================

  const renderQuestion = (question: ReportQuestion) => {
    const value = responses[question.id] ?? '';

    const label = (
      <Form.Label className="fw-semibold">
        {question.label}
        {question.required && (
          <span className="text-danger"> *</span>
        )}
      </Form.Label>
    );

    switch (question.type) {
      case 'content':
        return (
          <div className="review-question mb-4" key={question.id}>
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
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            {question.description && (
              <Form.Text className="text-muted d-block mb-2">
                {question.description}
              </Form.Text>
            )}

            <Form.Control
              type="text"
              value={String(value)}
              placeholder={question.placeholder || ''}
              onChange={event =>
                updateResponse(
                  question.id,
                  event.currentTarget.value
                )
              }
            />
          </Form.Group>
        );

      case 'long_text':
        return (
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            {question.description && (
              <Form.Text className="text-muted d-block mb-2">
                {question.description}
              </Form.Text>
            )}

            <Form.Control
              as="textarea"
              rows={4}
              value={String(value)}
              placeholder={question.placeholder || ''}
              onChange={event =>
                updateResponse(
                  question.id,
                  event.currentTarget.value
                )
              }
            />
          </Form.Group>
        );

      case 'number':
        return (
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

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
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            <Form.Control
              type="date"
              value={String(value)}
              onChange={event =>
                updateResponse(
                  question.id,
                  event.currentTarget.value
                )
              }
            />
          </Form.Group>
        );

      case 'radio':
        return (
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            {question.description && (
              <Form.Text className="text-muted d-block mb-2">
                {question.description}
              </Form.Text>
            )}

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
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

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
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            {(question.options || []).map(option => (
              <Form.Check
                key={option}
                type="checkbox"
                label={option}
                checked={selectedValues.includes(option)}
                onChange={event => {
                  const updated = event.currentTarget.checked
                    ? [...selectedValues, option]
                    : selectedValues.filter(
                        item => item !== option
                      );

                  updateResponse(question.id, updated);
                }}
              />
            ))}
          </Form.Group>
        );
      }

      case 'dropdown':
        return (
          <Form.Group className="review-question mb-4" key={question.id}>
            {label}

            <Form.Select
              value={String(value)}
              onChange={event =>
                updateResponse(
                  question.id,
                  event.currentTarget.value
                )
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
          <div className="review-question mb-4" key={question.id}>
            {question.label && (
              <h5>{question.label}</h5>
            )}

            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <OwnerForm
              owner={value || { ...emptyOwner }}
              setOwner={nextValue =>
                updateOwner(question.id, nextValue)
              }
            />
          </div>
        );

      case 'owner_information_ac':
        return (
          <div className="review-question mb-4" key={question.id}>
            {question.label && (
              <h5>{question.label}</h5>
            )}

            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <ACOwnerForm
              owner={value || { ...emptyACOwner }}
              setOwner={nextValue =>
                updateACOwner(question.id, nextValue)
              }
            />
          </div>
        );

      case 'animal_information_ac':
        return (
          <div className="review-question mb-4" key={question.id}>
            {question.label && (
              <h5>{question.label}</h5>
            )}

            {question.description && (
              <p className="text-muted">
                {question.description}
              </p>
            )}

            <ACAnimalForm
              animal={value || { ...emptyACAnimal }}
              updateAnimal={(field, nextValue) =>
                updateACAnimal(
                  question.id,
                  field,
                  nextValue
                )
              }
            />
          </div>
        );

      case 'animal_information':
        return (
          <div className="review-question mb-4" key={question.id}>
            {question.label && (
              <h5>{question.label}</h5>
            )}

            <Alert variant="info">
              {formatScalar(value) || 'No animal information recorded.'}
            </Alert>
          </div>
        );

      case 'file_upload': {
        const files = (submission?.files ?? []).filter(
          file => file.question_id === question.id
        );

        return (
          <div className="review-question mb-4" key={question.id}>
            {label}

            {files.length === 0 ? (
              <p className="text-muted">
                No files uploaded.
              </p>
            ) : (
              <ul>
                {files.map(file => (
                  <li key={file.id}>
                    {file.download_url ? (
                      <a
                        href={file.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {file.original_name}
                      </a>
                    ) : (
                      file.original_name
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }

      case 'signature':
        return (
          <div className="review-question mb-4" key={question.id}>
            {label}

            {value?.method === 'typed' ? (
              <div
                style={{
                  fontFamily: 'cursive',
                  fontSize: '1.8rem',
                  fontStyle: 'italic',
                  padding: '8px 0',
                }}
              >
                {value.value}
              </div>
            ) : value?.method === 'drawn' ? (
              <p className="text-muted">
                Drawn signature was submitted.
              </p>
            ) : (
              <p className="text-muted">
                No signature provided.
              </p>
            )}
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

  const validateResponses = (): boolean => {
    if (!submission?.form_definition?.sections) {
      return false;
    }

    for (const section of submission.form_definition.sections) {
      if (!conditionsMatch(section.condition, responses)) {
        continue;
      }

      for (const question of section.questions || []) {
        if (!conditionsMatch(question.condition, responses)) {
          continue;
        }

        if (
          question.staffOnly ||
          question.type === 'content' ||
          question.type === 'owner_information' ||
          question.type === 'owner_information_ac' ||
          question.type === 'animal_information' ||
          question.type === 'animal_information_ac' ||
          question.type === 'file_upload' ||
          question.type === 'signature'
        ) {
          continue;
        }

        if (!question.required) continue;

        if (isEmpty(responses[question.id])) {
          setSaveError(
            `Please complete "${question.label || 'a required question'}".`
          );

          return false;
        }
      }
    }

    return true;
  };

  // ====================================================
  // SAVE RESPONSES
  // ====================================================

  const saveResponses = async () => {
    if (!id || !submission || saving || !hasChanges) {
      return;
    }

    setSaveError('');
    setSuccessMessage('');

    if (!validateResponses()) return;

    try {
      setSaving(true);

      const response = await api.patch(
        `/forms/submissions/${id}/responses`,
        {
          responses,
        }
      );

      const updatedSubmission =
        response.data.submission ?? response.data;

      setSubmission(previous => {
        if (!previous) return previous;

        return {
          ...previous,
          ...updatedSubmission,
          responses:
            updatedSubmission.responses ?? responses,
        };
      });

      setResponses(
        updatedSubmission.responses ?? responses
      );

      setSuccessMessage('Report responses saved successfully.');
    } catch (err: any) {
      console.error('Failed to save Bite Report responses:', err);

      setSaveError(
        err.response?.data?.message ||
        'Unable to save report responses.'
      );
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // PRINT / SAVE PDF
  // ====================================================

  const handlePrint = async () => {
    if (!id || generatingPdf) return;

    // Open one tab immediately so the browser doesn't block it.
    const newWindow = window.open('', '_blank');

    if (!newWindow) {
      setPdfError(
        'Your browser blocked the PDF window. Please allow pop-ups for this site and try again.'
      );
      return;
    }

    try {
      setGeneratingPdf(true);
      setPdfError('');

      newWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Preparing Bite Report PDF...</title>
            <style>
              body {
                font-family: Arial, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                margin: 0;
                color: #444;
              }
            </style>
          </head>
          <body>
            Preparing Bite Report PDF...
          </body>
        </html>
      `);

      newWindow.document.close();

      console.time('Bite Report PDF generation');

      const options = {
        margin: [0.2, 0.3, 0.3, 0.3] as [
          number,
          number,
          number,
          number
        ],
        filename: `bite-report-${id}.pdf`,
        image: {
          type: 'jpeg' as const,
          quality: 0.9,
        },
        html2canvas: {
          scale: 1.5,
          useCORS: true,
          logging: false,
          scrollY: 0,
          backgroundColor: '#ffffff',
        },
        jsPDF: {
          unit: 'in',
          format: 'letter',
          orientation: 'portrait' as const,
          compress: true,
        },
        pagebreak: {
          mode: ['css', 'legacy'],
          avoid: [
            '.block',
          ],
        },
      };

      const reviewPdf: Blob = await html2pdf()
        .set(options)
        .from(
          buildBiteReportPdf(
            submission?.id ?? id,
            visibleSections,
            responses,
            submission?.form_definition?.submissionMappings
          )
        )
        .outputPdf('blob');

      console.timeLog(
        'Bite Report PDF generation',
        'HTML PDF created'
      );

      // Send the PDF to the backend to append uploaded documents.
      const formData = new FormData();

      formData.append(
        'reviewPdf',
        reviewPdf,
        `bite-report-${id}.pdf`
      );

      const response = await api.post(
        `/forms/submissions/${id}/combined-pdf`,
        formData,
        {
          responseType: 'blob',
        }
      );

      console.timeLog(
        'Bite Report PDF generation',
        'Backend PDF completed'
      );

      const combinedPdf = new Blob(
        [response.data],
        { type: 'application/pdf' }
      );

      const pdfUrl = window.URL.createObjectURL(combinedPdf);

      // Reuse the tab we already opened.
      newWindow.location.href = pdfUrl;

      // Allow the browser PDF viewer time to load the document.
      window.setTimeout(() => {
        window.URL.revokeObjectURL(pdfUrl);
      }, 300000);

      console.timeEnd('Bite Report PDF generation');
    } catch (err: any) {
      console.error('Failed to generate Bite Report PDF:', err);

      if (!newWindow.closed) {
        newWindow.close();
      }

      setPdfError(
        'Unable to generate the Bite Report PDF. Please try again.'
      );
    } finally {
      setGeneratingPdf(false);
    }
  };

  // ====================================================
  // LOADING AND ERROR STATES
  // ====================================================

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" />
        <div className="mt-3">
          Loading Bite Report...
        </div>
      </Container>
    );
  }

  if (error || !submission) {
    return (
      <Container className="py-4">
        <Alert variant="danger">
          {error || 'Bite Report not found.'}
        </Alert>

        <Button
          variant="outline-secondary"
          onClick={() =>
            navigate('/animal-control-reports/bite-reports')
          }
        >
          Back to Bite Reports
        </Button>
      </Container>
    );
  }

  // ====================================================
  // PAGE
  // ====================================================

  return (
    <Container
      fluid
      className="py-4 surrender-review-page bite-report-review-page"
    >
      <div className="review-toolbar mb-3 d-flex justify-content-between flex-wrap gap-2">
        <Button
          variant="outline-secondary"
          onClick={() =>
            navigate('/animal-control-reports/bite-reports')
          }
        >
          &larr; Back to Bite Reports
        </Button>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-primary"
            onClick={handlePrint}
            disabled={generatingPdf}
          >
            {generatingPdf ? (
              <>
                <Spinner
                  animation="border"
                  size="sm"
                  className="me-2"
                />
                Preparing PDF...
              </>
            ) : (
              <>
                <i className="bi bi-file-earmark-pdf me-2" />
                Print / Save PDF
              </>
            )}
          </Button>

          <Button
            variant="primary"
            onClick={saveResponses}
            disabled={saving || !hasChanges}
          >
            {saving ? (
              <>
                <Spinner
                  animation="border"
                  size="sm"
                  className="me-2"
                />
                Saving...
              </>
            ) : (
              <>
                <i className="bi bi-save me-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>

      {saveError && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setSaveError('')}
        >
          {saveError}
        </Alert>
      )}

      {successMessage && (
        <Alert
          variant="success"
          dismissible
          onClose={() => setSuccessMessage('')}
        >
          {successMessage}
        </Alert>
      )}

      {pdfError && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setPdfError('')}
        >
          {pdfError}
        </Alert>
      )}

      {hasChanges && (
        <Alert variant="info">
          You have unsaved changes to this report.
        </Alert>
      )}

      <div className="review-document">
        <div className="review-document-header">
          <div>
            <h1>
              {submission.form_name || 'Bite Report'}
            </h1>
          </div>
        </div>

        <Card className="review-summary-card mb-4">
          <Card.Body>
            <Row>
              <Col md={6} className="review-summary-item">
                <div className="review-field-label">
                  Date Submitted
                </div>

                <div className="review-field-value">
                  {formatDate(submission.submitted_at)}
                </div>
              </Col>

              <Col md={6} className="review-summary-item">
                <div className="review-field-label">
                  Report ID
                </div>

                <div className="review-field-value">
                  {submission.id}
                </div>
              </Col>
            </Row>
          </Card.Body>
        </Card>

        {visibleSections.length === 0 ? (
          <Alert variant="info">
            No questions are currently visible for this report.
          </Alert>
        ) : (
          visibleSections.map((section, sectionIndex) => (
            <Card
              className="review-section-card mb-4"
              key={section.id}
            >
              <Card.Header>
                <span className="review-section-number">
                  Section {sectionIndex + 1}
                </span>

                <h2>
                  {section.title || `Section ${sectionIndex + 1}`}
                </h2>

                {section.description && (
                  <p>{section.description}</p>
                )}
              </Card.Header>

              <Card.Body>
                <Row className="g-2">
                  {section.questions.map(question => {
                    const fullWidth =
                      FULL_WIDTH_QUESTION_TYPES.has(question.type);

                    return (
                      <Col
                        key={question.id}
                        xs={12}
                        md={fullWidth ? 12 : 6}
                      >
                        {renderQuestion(question)}
                      </Col>
                    );
                  })}
                </Row>
              </Card.Body>
            </Card>
          ))
        )}
      </div>

      <div className="d-flex justify-content-end gap-2 mt-4 mb-5">
        <Button
          variant="outline-secondary"
          onClick={() =>
            navigate('/animal-control-reports/bite-reports')
          }
        >
          Back to Bite Reports
        </Button>

        <Button
          variant="primary"
          onClick={saveResponses}
          disabled={saving || !hasChanges}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </Container>
  );
};

export default ReviewBiteReport;