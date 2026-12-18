
import { useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Button,
  Card,
  Form,
  Pagination,
  Spinner,
  Table
} from 'react-bootstrap';

import { api } from '../../../api/api';
import type { ShelterPerson } from '../shelterOperations.types';
import { useNavigate } from 'react-router-dom';

const PAGE_SIZE = 100;

interface PaginationData {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

function getPersonName(person: ShelterPerson): string {
  if (person.display_name) return person.display_name;

  if (person.organization_name) return person.organization_name;

  return [
    person.first_name,
    person.last_name
  ].filter(Boolean).join(' ') || 'Unnamed person';
}

function getAddress(person: ShelterPerson): string {
  const firstLine = person.address || '';
  const secondLine = person.secondary_address || '';

  const cityStateZip = [
    person.city,
    person.state,
    person.zip_code
  ].filter(Boolean).join(' ');

  return [
    firstLine,
    secondLine,
    cityStateZip
  ].filter(Boolean).join(', ') || '—';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString();
}

function getPageItems(currentPage: number, totalPages: number) {
  if (totalPages <= 12) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1
    );
  }

  if (currentPage <= 6) {
    return [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
      'ellipsis',
      totalPages - 1,
      totalPages
    ] as const;
  }

  if (currentPage >= totalPages - 5) {
    return [
      1,
      2,
      'ellipsis',
      ...Array.from(
        { length: 10 },
        (_, index) => totalPages - 9 + index
      )
    ] as const;
  }

  return [
    1,
    'ellipsis',
    ...Array.from(
      { length: 9 },
      (_, index) => currentPage - 4 + index
    ),
    'ellipsis',
    totalPages
  ] as const;
}

export default function ShelterPeopleTab() {
  const [people, setPeople] = useState<ShelterPerson[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: PAGE_SIZE,
    totalRecords: 0,
    totalPages: 0
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const navigate = useNavigate();

  // Debounce search input.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  // Load the requested page from the backend.
  useEffect(() => {
    let cancelled = false;

    const loadPeople = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await api.get('/shelter-operations/people', {
          params: {
            module: 'shelter_operations',
            q: debouncedSearch || undefined,
            page,
            limit: PAGE_SIZE
          }
        });

        if (cancelled) return;

        const data = response.data;

        setPeople(
          Array.isArray(data.owners) ? data.owners : []
        );

        if (data.pagination) {
          setPagination(data.pagination);
        } else {
          setPagination({
            page,
            limit: PAGE_SIZE,
            totalRecords: data.owners?.length || 0,
            totalPages: 1
          });
        }
      } catch (err: any) {
        if (cancelled) return;

        console.error('LOAD PEOPLE ERROR:', err);

        setError(
          err.response?.data?.message ||
          'Unable to load people.'
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPeople();

    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, refreshKey]);

  const totalPages = Math.max(1, pagination.totalPages || 1);

  const pageItems = useMemo(
    () => getPageItems(page, totalPages),
    [page, totalPages]
  );

  const startRecord = pagination.totalRecords === 0
    ? 0
    : (page - 1) * PAGE_SIZE + 1;

  const endRecord = Math.min(
    page * PAGE_SIZE,
    pagination.totalRecords
  );

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;

    setPage(nextPage);
  };

  const renderPagination = () => (
    <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 px-3 py-3">
      <div className="text-muted small">
        Showing {startRecord.toLocaleString()}–
        {endRecord.toLocaleString()} of{' '}
        {pagination.totalRecords.toLocaleString()} records
      </div>

      {totalPages > 1 && (
        <Pagination className="mb-0 flex-wrap">
          <Pagination.Prev
            disabled={page <= 1 || loading}
            onClick={() => goToPage(page - 1)}
          />

          {pageItems.map((item, index) =>
            item === 'ellipsis' ? (
              <Pagination.Ellipsis
                key={`ellipsis-${index}`}
                disabled
              />
            ) : (
              <Pagination.Item
                key={item}
                active={page === item}
                disabled={loading}
                onClick={() => goToPage(item)}
              >
                {item}
              </Pagination.Item>
            )
          )}

          <Pagination.Next
            disabled={page >= totalPages || loading}
            onClick={() => goToPage(page + 1)}
          />
        </Pagination>
      )}
    </div>
  );

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-3">
        <div>
          <h4 className="fw-bold mb-1">People</h4>

          <div className="text-muted small">
            {pagination.totalRecords.toLocaleString()}{' '}
            {pagination.totalRecords === 1 ? 'record' : 'records'}
          </div>
        </div>

        <Form.Control
          type="search"
          placeholder="Search people..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ maxWidth: '320px' }}
        />
      </div>

      {error && (
        <Alert
          variant="danger"
          className="d-flex justify-content-between align-items-center"
        >
          <span>{error}</span>

          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            Retry
          </Button>
        </Alert>
      )}

      <Card className="border-0 shadow-sm">
        {renderPagination()}

        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Updated At</th>
                  <th>Name</th>
                  <th>Address</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5">
                      <Spinner animation="border" size="sm" className="me-2" />
                      Loading people...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-muted">
                      Unable to load people.
                    </td>
                  </tr>
                ) : people.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-muted">
                      No people found.
                    </td>
                  </tr>
                ) : (
                  people.map((person) => (
                    <tr key={person.id}>
                      <td>
                        {formatDate(person.updated_at || person.created_at)}
                      </td>

                      <td>
                        <Button
                          variant="link"
                          className="p-0 fw-semibold text-decoration-none"
                          onClick={() =>
                            navigate(`/shelter-operations/people/${person.id}`)
                          }
                        >
                          {getPersonName(person)}
                        </Button>
                      </td>

                      <td>{getAddress(person)}</td>
                      <td>{person.phone || '—'}</td>
                      <td>{person.email || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>

        {renderPagination()}
      </Card>
    </div>
  );
}
