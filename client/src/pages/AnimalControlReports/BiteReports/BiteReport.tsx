import { useEffect, useMemo, useState } from 'react';

import {
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Table,
  Form,
  Pagination,
} from 'react-bootstrap';

import { Link, useNavigate } from 'react-router-dom';

import { api } from '../../../api/api';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import {
  faMagnifyingGlass,
  faSearch,
  faChevronLeft,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons';

interface AnimalControlForm {
  id: number;
  name: string;
  slug: string;
  description?: string;
  form_type?: string;
  created_at?: string;
  updated_at?: string;
  submission_count?: number;
  definition?: {
    sections?: any[];
  };
}

interface Participant {
  person_id?: string;
  role?: string;
  person_snapshot?: Record<string, any>;
}

interface ReportAnimal {
  animal_id?: string | null;
  animal_snapshot?: Record<string, any>;
}

interface Submission {
  id: number;
  form_id?: number;
  created_at?: string;
  submitted_at?: string;
  responses?: Record<string, any>;
  participants?: Participant[];
  animals?: ReportAnimal[];
}

const PAGE_SIZE = 100;

function BiteReport() {
  const navigate = useNavigate();

  const [form, setForm] = useState<AnimalControlForm | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    document.title = 'Bite Reports | Animal Control Reports';
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');

      const formsRes = await api.get('/forms', {
        params: { form_type: 'animal_control_report' },
      });

      const fetchedForms =
        formsRes.data.forms ?? formsRes.data.data ?? formsRes.data;

      const forms: AnimalControlForm[] = Array.isArray(fetchedForms)
        ? fetchedForms
        : [];

      const currentForm =
        forms.find(
          item =>
            item.name?.trim().toLowerCase() === 'bite report'
        ) ?? null;

      setForm(currentForm);

      if (currentForm) {
        const submissionsRes = await api.get(
          `/forms/submissions?form_id=${currentForm.id}`
        );

        const fetchedSubmissions =
          submissionsRes.data.submissions ?? submissionsRes.data.data ?? submissionsRes.data;

        setSubmissions(
          Array.isArray(fetchedSubmissions)
            ? fetchedSubmissions
            : []
        );
      } else {
        setSubmissions([]);
      }

      setCurrentPage(1);

    } catch (err: any) {
      console.error('Error loading Bite Reports:', err);

      setError(
        err.response?.data?.message ||
        'Unable to load Bite Report information.'
      );

    } finally {
      setLoading(false);
    }
  };

  const handleCreateForm = async () => {
    try {
      setCreating(true);
      setError('');

      const res = await api.post('/forms', {
        name: 'Bite Report',
        slug: 'bite-report',
        description:
          'Animal bite incident report used by Animal Control personnel.',
        form_type: 'animal_control_report',
      });

      const newForm = res.data.form ?? res.data.data ?? res.data;

      if (!newForm?.id) {
        throw new Error('The Bite Report form was created, but no ID was returned.');
      }

      navigate(`/forms/${newForm.id}/edit`);

    } catch (err: any) {
      console.error('Error creating Bite Report form:', err);

      if (err.response?.status === 409) {
        await fetchData();
      } else {
        setError(
          err.response?.data?.message ||
          'Unable to create the Bite Report form.'
        );
      }

    } finally {
      setCreating(false);
    }
  };

  const handleEditForm = () => {
    if (form) {
      navigate(`/forms/${form.id}/edit`);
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

  const getAnswerText = (value: any): string => {
    if (value === null || value === undefined) return '';

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return String(value);
    }

    if (Array.isArray(value)) {
      return value.map(getAnswerText).filter(Boolean).join(' ');
    }

    if (typeof value === 'object') {
      return Object.values(value)
        .map(getAnswerText)
        .filter(Boolean)
        .join(' ');
    }

    return '';
  };

  const getParticipantName = (participant: Participant) => {
    const person = participant.person_snapshot || {};

    const firstName = person.first_name || person.firstName || '';
    const lastName = person.last_name || person.lastName || '';

    const fullName =
      `${firstName} ${lastName}`.trim() ||
      person.name ||
      person.display_name ||
      person.organization_name;

    return fullName || 'Unknown Person';
  };

  const getParticipantsByRole = (
    submission: Submission,
    roles: string[]
  ) => {
    return (submission.participants || [])
      .filter(participant =>
        roles.includes((participant.role || '').toLowerCase())
      )
      .map(getParticipantName)
      .filter(Boolean)
      .join(', ') || '—';
  };

  const getAnimalNames = (submission: Submission) => {
    return (submission.animals || [])
      .map(animal => {
        const snapshot = animal.animal_snapshot || {};

        return (
          snapshot.name ||
          snapshot.animal_name ||
          'Unnamed Animal'
        );
      })
      .join(', ') || '—';
  };

  const getIncidentAddress = (submission: Submission) => {
    const responses = submission.responses || {};

    // Search/display response values until the form's
    // configurable address mapping is implemented.
    const addressTerms = [
      'address',
      'location',
      'street',
      'incident_location',
      'incident_address',
    ];

    for (const [key, value] of Object.entries(responses)) {
      const normalizedKey = key.toLowerCase();

      if (addressTerms.some(term => normalizedKey.includes(term))) {
        const text = getAnswerText(value).trim();

        if (text) return text;
      }
    }

    return '—';
  };

  const getVictimName = (submission: Submission) => {
    return getParticipantsByRole(submission, ['victim']);
  };

  const getOwnerName = (submission: Submission) => {
    return getParticipantsByRole(submission, [
      'owner',
      'suspected_owner',
    ]);
  };

  const sortedSubmissions = useMemo(() => {
    return [...submissions].sort((a, b) => {
      const dateA = new Date(
        a.submitted_at || a.created_at || 0
      ).getTime();

      const dateB = new Date(
        b.submitted_at || b.created_at || 0
      ).getTime();

      return (
        (Number.isNaN(dateB) ? 0 : dateB) -
        (Number.isNaN(dateA) ? 0 : dateA)
      );
    });
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) return sortedSubmissions;

    return sortedSubmissions.filter(submission => {
      const searchableValues = [
        getIncidentAddress(submission),
        getVictimName(submission),
        getOwnerName(submission),
        getAnimalNames(submission),
        getAnswerText(submission.responses || {}),
      ];

      return searchableValues.some(value =>
        value.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [sortedSubmissions, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSubmissions.length / PAGE_SIZE)
  );

  const paginatedSubmissions = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;

    return filteredSubmissions.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );
  }, [filteredSubmissions, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const getPageNumbers = () => {
    const pages: number[] = [];

    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  };

  return (
    <>
      <Row className="align-items-center mb-4">
        <Col>
          <h2 className="mb-1">Bite Reports</h2>
          <p className="text-muted mb-0">
            Manage the Bite Report form and review submitted incident reports.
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
            Loading Bite Report information...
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
                  <h5>No Bite Report Form Found</h5>
                  <p className="text-muted">
                    Create your Bite Report form to get started.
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
                      'Create Bite Report Form'
                    )}
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* SUBMISSIONS */}
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-3 gap-2">
        <div>
            <h4 className="mb-1">Submissions</h4>
        </div>

        <div className="d-flex align-items-center gap-3">
            <span className="text-muted">
            {filteredSubmissions.length} Total
            </span>

            <Button
            variant="primary"
            onClick={() => navigate('/bite-report-submissions/new')}
            >
            <i className="bi bi-plus-circle me-2" />
            New Bite Report
            </Button>
        </div>
        </div>

          <Card className="shadow-sm">
            {!form ? (
              <Card.Body className="text-center py-5">
                <h5>No Bite Report Form</h5>
                <p className="text-muted mb-0">
                  Create the Bite Report form before submissions can be received.
                </p>
              </Card.Body>
            ) : submissions.length === 0 ? (
              <Card.Body className="text-center py-5">
                <h5>No Submissions Yet</h5>
                <p className="text-muted mb-0">
                  Submitted bite reports will appear here.
                </p>
              </Card.Body>
            ) : (
              <Card.Body>
                <Row className="mb-3">
                  <Col md={6} lg={5}>
                    <Form.Group>
                      <Form.Control
                        type="search"
                        placeholder="Search address, victim, owner, or animal..."
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                      />
                    </Form.Group>
                  </Col>
                </Row>

                {filteredSubmissions.length === 0 ? (
                  <div className="text-center py-5">
                    <h5>No Matching Reports</h5>
                    <p className="text-muted mb-0">
                      Try a different search term.
                    </p>
                  </div>
                ) : (
                  <>
                    <Table
                      responsive
                      hover
                      className="mb-3 align-middle"
                    >
                      <thead className="table-light">
                        <tr>
                          <th>Date Submitted</th>
                          <th>Incident Address</th>
                          <th>Victim</th>
                          <th>Owner / Suspected Owner</th>
                          <th>Animal(s)</th>
                          <th className="text-end">Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {paginatedSubmissions.map(submission => (
                          <tr key={submission.id}>
                            <td>
                              {formatDate(
                                submission.submitted_at ||
                                submission.created_at
                              )}
                            </td>

                            <td>{getIncidentAddress(submission)}</td>

                            <td>{getVictimName(submission)}</td>

                            <td>{getOwnerName(submission)}</td>

                            <td>{getAnimalNames(submission)}</td>

                            <td className="text-end">
                              <Button
                                as={Link as any}
                                to={`/bite-report-submissions/${submission.id}`}
                                variant="outline-primary"
                                size="sm"
                              >
                                <FontAwesomeIcon
                                  icon={faMagnifyingGlass}
                                  className="me-2"
                                />
                                View
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>

                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3">
                      <small className="text-muted">
                        Showing {(currentPage - 1) * PAGE_SIZE + 1}
                        {' '}–{' '}
                        {Math.min(
                          currentPage * PAGE_SIZE,
                          filteredSubmissions.length
                        )}
                        {' '}of {filteredSubmissions.length}
                      </small>

                      {totalPages > 1 && (
                        <Pagination className="mb-0">
                          <Pagination.Prev
                            disabled={currentPage === 1}
                            onClick={() =>
                              setCurrentPage(prev => Math.max(1, prev - 1))
                            }
                          />

                          {getPageNumbers()[0] > 1 && (
                            <>
                              <Pagination.Item
                                onClick={() => setCurrentPage(1)}
                              >
                                1
                              </Pagination.Item>

                              {getPageNumbers()[0] > 2 && (
                                <Pagination.Ellipsis disabled />
                              )}
                            </>
                          )}

                          {getPageNumbers().map(page => (
                            <Pagination.Item
                              key={page}
                              active={page === currentPage}
                              onClick={() => setCurrentPage(page)}
                            >
                              {page}
                            </Pagination.Item>
                          ))}

                          {getPageNumbers()[getPageNumbers().length - 1] < totalPages && (
                            <>
                              {getPageNumbers()[getPageNumbers().length - 1] < totalPages - 1 && (
                                <Pagination.Ellipsis disabled />
                              )}

                              <Pagination.Item
                                onClick={() => setCurrentPage(totalPages)}
                              >
                                {totalPages}
                              </Pagination.Item>
                            </>
                          )}

                          <Pagination.Next
                            disabled={currentPage === totalPages}
                            onClick={() =>
                              setCurrentPage(prev =>
                                Math.min(totalPages, prev + 1)
                              )
                            }
                          />
                        </Pagination>
                      )}
                    </div>
                  </>
                )}
              </Card.Body>
            )}
          </Card>
        </>
      )}
    </>
  );
}

export default BiteReport;