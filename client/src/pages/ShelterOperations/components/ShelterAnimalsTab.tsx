
import { useEffect, useState } from 'react';

import {
  Alert,
  Badge,
  Button,
  Card,
  Form,
  Pagination,
  Spinner,
  Table
} from 'react-bootstrap';

import { api } from '../../../api/api';

import type { ShelterAnimal } from '../shelterOperations.types';

const PAGE_SIZE = 100;

type AnimalFilter = 'custody' | 'all';

interface PaginationData {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

type PageItem = number | 'ellipsis-start' | 'ellipsis-end';

function formatDate(value?: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString();
}

function getAnimalName(animal: ShelterAnimal): string {
  return animal.name?.trim() || 'Unnamed animal';
}

function getBreed(animal: ShelterAnimal): string {
  return [
    animal.primary_breed,
    animal.secondary_breed
  ].filter(Boolean).join(' / ') || '—';
}

function getColor(animal: ShelterAnimal): string {
  return [
    animal.primary_color,
    animal.secondary_color
  ].filter(Boolean).join(' / ') || '—';
}

function getAge(animal: ShelterAnimal): string {
  const years = animal.age_years;
  const months = animal.age_months;

  if (years == null && months == null) return '—';

  const parts: string[] = [];

  if (years != null && years > 0) {
    parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  }

  if (months != null && months > 0) {
    parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
  }

  return parts.length ? parts.join(', ') : 'Under 1 month';
}

function getStatus(animal: ShelterAnimal): string {
  return animal.status || animal.custody_status || 'Not recorded';
}

function getPageItems(
  currentPage: number,
  totalPages: number
): PageItem[] {
  if (totalPages <= 12) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1
    );
  }

  // Near the beginning: show the first 10 pages.
  if (currentPage <= 6) {
    return [
      ...Array.from({ length: 10 }, (_, index) => index + 1),
      'ellipsis-end',
      totalPages - 1,
      totalPages
    ];
  }

  // Near the end: show the last 10 pages.
  if (currentPage >= totalPages - 5) {
    return [
      1,
      2,
      'ellipsis-start',
      ...Array.from(
        { length: 10 },
        (_, index) => totalPages - 9 + index
      )
    ];
  }

  // Middle pages: show the current page and nearby pages.
  return [
    1,
    'ellipsis-start',
    ...Array.from(
      { length: 9 },
      (_, index) => currentPage - 4 + index
    ),
    'ellipsis-end',
    totalPages - 1,
    totalPages
  ];
}

export default function ShelterAnimalsTab() {
  const [animals, setAnimals] = useState<ShelterAnimal[]>([]);

  const [filter, setFilter] = useState<AnimalFilter>('custody');
  const [search, setSearch] = useState('');

  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: PAGE_SIZE,
    totalRecords: 0,
    totalPages: 0
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ==========================================
  // LOAD ANIMALS
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    // Debounce search requests slightly.
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/shelter-operations/animals', {
          params: {
            module: 'shelter_operations',
            page,
            limit: PAGE_SIZE,
            filter,
            search: search.trim()
          }
        });

        if (cancelled) return;

        const records = response.data?.animals;

        const returnedAnimals: ShelterAnimal[] =
          Array.isArray(records) ? records : [];

        const returnedPagination = response.data?.pagination;

        setAnimals(returnedAnimals);

        if (returnedPagination) {
          setPagination({
            page: returnedPagination.page,
            limit: returnedPagination.limit,
            totalRecords: returnedPagination.totalRecords,
            totalPages: returnedPagination.totalPages
          });
        } else {
          // Fallback in case pagination metadata is missing.
          const totalRecords = returnedAnimals.length;

          setPagination({
            page,
            limit: PAGE_SIZE,
            totalRecords,
            totalPages: Math.ceil(totalRecords / PAGE_SIZE)
          });
        }

      } catch (err: any) {
        if (cancelled) return;

        console.error('Error loading shelter animals:', err);

        setError(
          err.response?.data?.message ||
          'Unable to load animals.'
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, search.trim() ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [page, filter, search]);

  // ==========================================
  // FILTER & SEARCH HANDLERS
  // ==========================================

  const changeFilter = (newFilter: AnimalFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  // ==========================================
  // PAGINATION
  // ==========================================

  const goToPage = (newPage: number) => {
    if (
      newPage < 1 ||
      newPage > pagination.totalPages ||
      newPage === page
    ) {
      return;
    }

    setPage(newPage);
  };

  const renderPagination = () => {
    if (pagination.totalPages <= 1) return null;

    const pageItems = getPageItems(
      page,
      pagination.totalPages
    );

    return (
      <div className="d-flex justify-content-center">
        <Pagination className="mb-0 flex-wrap">

          <Pagination.Prev
            disabled={page === 1 || loading}
            onClick={() => goToPage(page - 1)}
            aria-label="Previous page"
          />

          {pageItems.map((item, index) => {
            if (typeof item === 'string') {
              return (
                <Pagination.Ellipsis
                  key={`${item}-${index}`}
                  disabled
                />
              );
            }

            return (
              <Pagination.Item
                key={item}
                active={item === page}
                disabled={loading}
                onClick={() => goToPage(item)}
              >
                {item}
              </Pagination.Item>
            );
          })}

          <Pagination.Next
            disabled={page === pagination.totalPages || loading}
            onClick={() => goToPage(page + 1)}
            aria-label="Next page"
          />

        </Pagination>
      </div>
    );
  };

  const firstRecord =
    pagination.totalRecords === 0
      ? 0
      : (page - 1) * PAGE_SIZE + 1;

  const lastRecord = Math.min(
    page * PAGE_SIZE,
    pagination.totalRecords
  );

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div>

      {/* Header and Controls */}
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-3">

        <div>
          <h4 className="fw-bold mb-1">Animals</h4>

          <div className="text-muted small">
            {pagination.totalRecords.toLocaleString()} {pagination.totalRecords === 1 ? 'animal' : 'animals'}
          </div>
        </div>

        <div className="d-flex flex-column flex-sm-row gap-2">

          <div className="btn-group" role="group" aria-label="Animal filter">
            <Button
              variant={filter === 'custody' ? 'primary' : 'outline-primary'}
              onClick={() => changeFilter('custody')}
            >
              In Custody
            </Button>

            <Button
              variant={filter === 'all' ? 'primary' : 'outline-primary'}
              onClick={() => changeFilter('all')}
            >
              All Animals
            </Button>
          </div>

          <Form.Control
            type="search"
            placeholder="Search animals..."
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            style={{ minWidth: '220px' }}
          />

        </div>
      </div>

      {/* Error */}
      {error && (
        <Alert
          variant="danger"
          className="d-flex justify-content-between align-items-center"
        >
          <span>{error}</span>

          <Button
            size="sm"
            variant="outline-danger"
            onClick={() => setPage((current) => current)}
          >
            Retry
          </Button>
        </Alert>
      )}

      {/* Record Range */}
      {!error && (
        <div className="d-flex justify-content-between align-items-center mb-2">
          <div className="small text-muted">
            {loading
              ? 'Loading animals...'
              : `Showing ${firstRecord.toLocaleString()}–${lastRecord.toLocaleString()} of ${pagination.totalRecords.toLocaleString()} animals`}
          </div>
        </div>
      )}

      {/* Top Pagination */}
      {!loading && !error && renderPagination()}

      {/* Animals Table */}
      <Card className="border-0 shadow-sm my-3">
        <Card.Body className="p-0">

          {loading ? (
            <div className="d-flex justify-content-center align-items-center py-5">
              <Spinner animation="border" role="status" />
              <span className="ms-3 text-muted">
                Loading animals...
              </span>
            </div>
          ) : error ? (
            <div className="text-center py-5 text-muted">
              Animals could not be loaded.
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">

                <thead className="table-light">
                  <tr>
                    <th>Intake Date</th>
                    <th>Name</th>
                    <th>Species</th>
                    <th>Breed</th>
                    <th>Color</th>
                    <th>Sex</th>
                    <th>Age</th>
                    <th>Location</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {animals.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="text-center py-5 text-muted"
                      >
                        {filter === 'custody'
                          ? 'No animals with a recorded in-custody status were found.'
                          : 'No animals found.'}
                      </td>
                    </tr>
                  ) : (
                    animals.map((animal) => (
                      <tr key={animal.id}>

                        <td>
                          {formatDate(animal.intake_date || animal.created_at)}
                        </td>

                        <td className="fw-semibold">
                          {getAnimalName(animal)}
                        </td>

                        <td>{animal.species || '—'}</td>

                        <td>{getBreed(animal)}</td>

                        <td>{getColor(animal)}</td>

                        <td>{animal.sex || '—'}</td>

                        <td>{getAge(animal)}</td>

                        <td>{animal.location || '—'}</td>

                        <td>
                          <Badge bg="secondary">
                            {getStatus(animal)}
                          </Badge>
                        </td>

                      </tr>
                    ))
                  )}
                </tbody>

              </Table>
            </div>
          )}

        </Card.Body>
      </Card>

      {/* Bottom Pagination */}
      {!loading && !error && renderPagination()}

      {/* Custody Explanation */}
      {filter === 'custody' && (
        <div className="small text-muted mt-2">
          In-custody filtering currently depends on a status field being returned by the API.
          Animals without a recognized custody status appear under All Animals.
        </div>
      )}

    </div>
  );
}
