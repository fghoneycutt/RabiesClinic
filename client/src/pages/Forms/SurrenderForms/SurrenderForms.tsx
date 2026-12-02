
import { useEffect, useMemo, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Table,
  Badge,
  Tabs,
  Tab,
  Modal,
} from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';

import { api } from '../../../api/api';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faCheck,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';

interface SubmissionMapping {
  questionId: string;
  field?: string;
  answerMappings?: Record<string, string>;
}

interface FormDefinition {
  sections?: {
    questions?: {
      id: string;
      type: string;
      label?: string;
    }[];
  }[];
  submissionMappings?: {
    owner_name?: SubmissionMapping;
    owner_email?: SubmissionMapping;
    owner_phone?: SubmissionMapping;
    animal_name?: SubmissionMapping;
    species?: SubmissionMapping;
    surrender_type?: SubmissionMapping;
  };
}

interface SurrenderForm {
  id: number;
  name: string;
  slug: string;
  organization_slug?: string;
  description?: string;
  form_type?: string;
  created_at?: string;
  updated_at?: string;
  submission_count?: number;
  definition?: FormDefinition;
}

interface FormSnapshot {
  sections?: {
    questions?: {
      id: string;
      type: string;
      label?: string;
    }[];
  }[];
}

interface Submission {
  id: number;
  form_id?: number;
  species?: string | null;
  surrender_type?: string | null;
  status?: string;
  created_at?: string;
  submitted_at?: string;
  responses?: Record<string, any> | string;
  form_snapshot?: FormSnapshot;
}

const submissionStatuses = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'denied', label: 'Denied' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

function SurrenderForms() {
  const navigate = useNavigate();

  const [form, setForm] = useState<SurrenderForm | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [activeStatus, setActiveStatus] = useState('submitted');

  const [linkCopied, setLinkCopied] = useState(false);

  const [submissionToDelete, setSubmissionToDelete] =
    useState<Submission | null>(null);

  const [deletingSubmission, setDeletingSubmission] = useState(false);

  document.title = 'Animal Surrender';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');

      const formsRes = await api.get('/forms?form_type=surrender');

      const fetchedForms = formsRes.data.forms ?? formsRes.data;

      // There should only ever be one surrender application.
      const currentForm = Array.isArray(fetchedForms)
        ? fetchedForms[0] ?? null
        : null;

      setForm(currentForm);

      if (currentForm) {
        const submissionsRes = await api.get(
          `/forms/submissions?form_id=${currentForm.id}`
        );

        const fetchedSubmissions =
          submissionsRes.data.submissions ?? submissionsRes.data;

        setSubmissions(
          Array.isArray(fetchedSubmissions)
            ? fetchedSubmissions
            : []
        );
      } else {
        setSubmissions([]);
      }
    } catch (err) {
      console.error(err);
      setError('Unable to load surrender form information.');
    } finally {
      setLoading(false);
    }
  };

  const getResponses = (
    submission: Submission
  ): Record<string, any> => {
    if (!submission.responses) return {};

    if (typeof submission.responses === 'string') {
      try {
        return JSON.parse(submission.responses);
      } catch {
        return {};
      }
    }

    return submission.responses;
  };

  // Retrieve an answer using the question ID configured in FormBuilder.
  const getMappedAnswer = (
    submission: Submission,
    mapping?: SubmissionMapping
  ): any => {
    if (!mapping?.questionId) return null;

    const responses = getResponses(submission);

    return responses[mapping.questionId] ?? null;
  };

  const getOwnerName = (submission: Submission) => {
    const mapping = form?.definition?.submissionMappings?.owner_name;

    const ownerInfo = getMappedAnswer(submission, mapping);

    if (!ownerInfo || typeof ownerInfo !== 'object') {
      return '—';
    }

    // Support the standard owner information answer structure.
    const firstName =
      typeof ownerInfo.first_name === 'string'
        ? ownerInfo.first_name.trim()
        : '';

    const lastName =
      typeof ownerInfo.last_name === 'string'
        ? ownerInfo.last_name.trim()
        : '';

    const fullName =
      typeof ownerInfo.full_name === 'string'
        ? ownerInfo.full_name.trim()
        : '';

    return (
      fullName ||
      `${firstName} ${lastName}`.trim() ||
      '—'
    );
  };

  const getSpecies = (submission: Submission) => {
    const mapping = form?.definition?.submissionMappings?.species;

    const answer = getMappedAnswer(submission, mapping);

    if (typeof answer === 'string' && answer.trim()) {
      return answer.trim();
    }

    // Backward compatibility for submissions created before mapping
    // configuration was introduced.
    if (submission.species) {
      return submission.species.charAt(0).toUpperCase() +
        submission.species.slice(1);
    }

    return '—';
  };

  const getSurrenderType = (submission: Submission) => {
    const mapping =
      form?.definition?.submissionMappings?.surrender_type;

    const answer = getMappedAnswer(submission, mapping);

    if (typeof answer === 'string' && answer.trim()) {
      const friendlyLabel = mapping?.answerMappings?.[answer];

      return friendlyLabel || answer;
    }

    // Backward compatibility for submissions created before mapping
    // configuration was introduced.
    return submission.surrender_type || '—';
  };

  const handleCreateForm = async () => {
    try {
      setCreating(true);
      setError('');

      const res = await api.post('/forms', {
        name: 'Animal Surrender Application',
        slug: 'animal-surrender-application',
        description: 'Online animal surrender application.',
        form_type: 'surrender',
      });

      const newForm = res.data.form ?? res.data;

      navigate(`/forms/${newForm.id}/edit`);
    } catch (err: any) {
      console.error(err);

      if (err.response?.status === 409) {
        // The form may already exist. Reload it and open the editor.
        await fetchData();

        const formsRes = await api.get('/forms?form_type=surrender');
        const fetchedForms = formsRes.data.forms ?? formsRes.data;

        const existingForm = Array.isArray(fetchedForms)
          ? fetchedForms[0] ?? null
          : null;

        if (existingForm) {
          navigate(`/forms/${existingForm.id}/edit`);
        } else {
          setError(
            'The surrender form already exists, but could not be retrieved.'
          );
        }
      } else {
        setError(
          err.response?.data?.message || 'Unable to create form.'
        );
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCopyPublicLink = async () => {
    if (!form?.organization_slug) {
      setError('Unable to determine your organization’s public form URL.');
      return;
    }

    try {
      const publicUrl =
        `${window.location.origin}/surrender/${form.organization_slug}/${form.slug}`;

      await navigator.clipboard.writeText(publicUrl);

      setLinkCopied(true);

      setTimeout(() => {
        setLinkCopied(false);
      }, 1500);
    } catch (err) {
      console.error('Unable to copy public link:', err);
      setError('Unable to copy the public link.');
    }
  };

  const handleEditForm = () => {
    if (form) {
      navigate(`/forms/${form.id}/edit`);
    }
  };

  const handleDeleteSubmission = async () => {
    if (!submissionToDelete || deletingSubmission) return;

    try {
      setDeletingSubmission(true);
      setError('');

      await api.delete(
        `/forms/submissions/${submissionToDelete.id}`
      );

      setSubmissions(prev =>
        prev.filter(
          submission => submission.id !== submissionToDelete.id
        )
      );

      setSubmissionToDelete(null);
    } catch (err: any) {
      console.error('Failed to delete surrender submission:', err);

      setError(
        err.response?.data?.message ||
        'Unable to delete this surrender application. Please try again.'
      );
    } finally {
      setDeletingSubmission(false);
    }
  };

  const formatDate = (date?: string) => {
    if (!date) return '—';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleString(undefined, {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const normalizeStatus = (status?: string) => {
    const normalized = (status || 'submitted').toLowerCase();

    // Support older status values if any already exist.
    if (normalized === 'rejected') return 'denied';
    if (normalized === 'completed') return 'approved';

    return normalized;
  };

  const formatStatus = (status?: string) => {
    const normalized = normalizeStatus(status);

    const variants: Record<string, string> = {
      submitted: 'primary',
      under_review: 'warning',
      approved: 'success',
      denied: 'danger',
      withdrawn: 'secondary',
    };

    const labels: Record<string, string> = {
      submitted: 'Submitted',
      under_review: 'Under Review',
      approved: 'Approved',
      denied: 'Denied',
      withdrawn: 'Withdrawn',
    };

    return (
      <Badge bg={variants[normalized] || 'secondary'}>
        {labels[normalized] || normalized.replace(/_/g, ' ')}
      </Badge>
    );
  };

  // Sort submissions oldest first.
  const sortedSubmissions = useMemo(() => {
    return [...submissions].sort((a, b) => {
      const dateA = new Date(
        a.submitted_at || a.created_at || 0
      ).getTime();

      const dateB = new Date(
        b.submitted_at || b.created_at || 0
      ).getTime();

      const safeDateA = Number.isNaN(dateA) ? 0 : dateA;
      const safeDateB = Number.isNaN(dateB) ? 0 : dateB;

      return safeDateA - safeDateB;
    });
  }, [submissions]);

  const getSubmissionsByStatus = (status: string) => {
    return sortedSubmissions.filter(
      submission => normalizeStatus(submission.status) === status
    );
  };

  return (
    <>
      <Row className="align-items-center mb-4">
        <Col>
          <h2 className="mb-1">Animal Surrender</h2>
          <p className="text-muted mb-0">
            Manage your surrender application and review submissions.
          </p>
        </Col>
      </Row>

      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" role="status" />
          <p className="text-muted mt-2">
            Loading surrender information...
          </p>
        </div>
      ) : (
        <>
          {/* FORM MANAGEMENT */}
          <Card className="shadow-sm mb-4">
            <Card.Body>
              {form ? (
                <Row className="align-items-center">
                  <Col>
                    <h5 className="mb-1">{form.name}</h5>

                    <p className="text-muted mb-2">
                      {form.description || 'No description provided.'}
                    </p>

                    <div className="small text-muted">
                      <div>
                        <strong>Copy Application Link:</strong>
                      </div>

                      <span>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          onClick={handleCopyPublicLink}
                          title={linkCopied ? 'Copied!' : 'Copy public link'}
                          aria-label={
                            linkCopied ? 'Link copied' : 'Copy public link'
                          }
                        >
                          <FontAwesomeIcon
                            icon={linkCopied ? faCheck : faCopy}
                          />
                        </Button>
                      </span>
                    </div>
                  </Col>

                  <Col xs="auto">
                    <Button
                      variant="primary"
                      onClick={handleEditForm}
                    >
                      Edit Form
                    </Button>
                  </Col>
                </Row>
              ) : (
                <div className="text-center py-4">
                  <h5>No Surrender Form Found</h5>
                  <p className="text-muted">
                    Create your surrender application to get started.
                  </p>

                  <Button
                    variant="primary"
                    onClick={handleCreateForm}
                    disabled={creating}
                  >
                    {creating ? (
                      <>
                        <Spinner
                          animation="border"
                          size="sm"
                          className="me-2"
                        />
                        Creating...
                      </>
                    ) : (
                      'Create Surrender Form'
                    )}
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* SUBMISSIONS */}
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h4 className="mb-1">Surrender Submissions</h4>
            </div>

            <Badge bg="secondary" className="fs-6">
              {submissions.length} Total
            </Badge>
          </div>

          <Card className="shadow-sm">
            {submissions.length === 0 ? (
              <Card.Body className="text-center py-5">
                <h5>No Submissions Yet</h5>
                <p className="text-muted mb-0">
                  Submitted surrender applications will appear here.
                </p>
              </Card.Body>
            ) : (
              <Card.Body>
                <Tabs
                  activeKey={activeStatus}
                  onSelect={key => {
                    if (key) setActiveStatus(key);
                  }}
                  className="mb-3"
                >
                  {submissionStatuses.map(status => {
                    const statusSubmissions = getSubmissionsByStatus(
                      status.value
                    );

                    return (
                      <Tab
                        key={status.value}
                        eventKey={status.value}
                        title={
                          <span>
                            {status.label}{' '}
                            <Badge
                              bg={
                                activeStatus === status.value
                                  ? 'primary'
                                  : 'secondary'
                              }
                            >
                              {statusSubmissions.length}
                            </Badge>
                          </span>
                        }
                      >
                        {statusSubmissions.length === 0 ? (
                          <div className="text-center py-5">
                            <h5>No {status.label} Submissions</h5>
                            <p className="text-muted mb-0">
                              Surrender applications with this status will
                              appear here.
                            </p>
                          </div>
                        ) : (
                          <Table
                            responsive
                            hover
                            className="mb-0 align-middle"
                          >
                            <thead className="table-light">
                              <tr>
                                <th>Owner Name</th>
                                <th>Date Submitted</th>
                                <th>Species</th>
                                <th>Surrender Type</th>
                                <th className="text-end">Actions</th>
                              </tr>
                            </thead>

                            <tbody>
                              {statusSubmissions.map(submission => (
                                <tr key={submission.id}>
                                  <td>
                                    <strong>{getOwnerName(submission)}</strong>
                                  </td>

                                  <td>
                                    {formatDate(
                                      submission.submitted_at || submission.created_at
                                    )}
                                  </td>

                                  <td>
                                    {getSpecies(submission)}
                                  </td>

                                  <td>
                                    {getSurrenderType(submission)}
                                  </td>

                                  <td className="text-end">
                                    <div className="d-flex flex-column align-items-end gap-2">
                                      <Button
                                        as={Link as any}
                                        to={`/surrender-submissions/${submission.id}`}
                                        variant="outline-primary"
                                        size="sm"
                                      >
                                        View
                                      </Button>

                                      <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => setSubmissionToDelete(submission)}
                                      >
                                        <FontAwesomeIcon
                                          icon={faTrash}
                                          className="me-2"
                                        />
                                        Delete
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        )}
                      </Tab>
                    );
                  })}
                </Tabs>
              </Card.Body>
            )}
          </Card>
        </>
      )}

      <Modal
        show={!!submissionToDelete}
        onHide={() => {
          if (!deletingSubmission) {
            setSubmissionToDelete(null);
          }
        }}
        centered
        size="sm"
      >
        <Modal.Header closeButton={!deletingSubmission}>
          <Modal.Title>Delete Surrender Application?</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          Are you sure you want to delete this surrender application?

          <p className="text-danger mb-0 mt-2">
            All data from this application will be permanently lost.
          </p>

          {submissionToDelete && (
            <div className="fw-semibold mt-3">
              Submission #{submissionToDelete.id}
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          <Button
            variant="outline-secondary"
            onClick={() => setSubmissionToDelete(null)}
            disabled={deletingSubmission}
          >
            Cancel
          </Button>

          <Button
            variant="danger"
            onClick={handleDeleteSubmission}
            disabled={deletingSubmission}
          >
            {deletingSubmission ? (
              <>
                <Spinner
                  animation="border"
                  size="sm"
                  className="me-2"
                />
                Deleting...
              </>
            ) : (
              <>
                <FontAwesomeIcon
                  icon={faTrash}
                  className="me-2"
                />
                Delete Application
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default SurrenderForms;