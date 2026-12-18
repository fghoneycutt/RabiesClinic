
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  Alert,
  Badge,
  Button,
  Card,
  Spinner,
  Table
} from 'react-bootstrap';

import {
  FaArrowLeft,
  FaPaw,
  FaSyncAlt,
  FaTrash
} from 'react-icons/fa';

import { api } from '../../../api/api';

import OwnerCard from '../../../components/owner/OwnerCard';

import type { Owner } from '../../../types/intake';

import type {
  ShelterAnimal
} from '../shelterOperations.types';

// ==========================================
// HELPERS
// ==========================================

function getPersonName(person: Owner): string {
  return [
    person.first_name,
    person.last_name
  ].filter(Boolean).join(' ') || 'Unnamed person';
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

  return parts.length
    ? parts.join(', ')
    : 'Under 1 month';
}

function getStatus(animal: ShelterAnimal): string {
  return animal.status || animal.custody_status || 'Not recorded';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString();
}

// ==========================================
// COMPONENT
// ==========================================

export default function OwnerProfile() {
  const { ownerId } = useParams();
  const navigate = useNavigate();

  // ==========================================
  // STATE
  // ==========================================

  const [owner, setOwner] = useState<Owner | null>(null);
  const [animals, setAnimals] = useState<ShelterAnimal[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [editingOwner, setEditingOwner] = useState(false);
  const [deletingAnimalId, setDeletingAnimalId] = useState<string | null>(null);

  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // ==========================================
  // DOCUMENT TITLE
  // ==========================================

  useEffect(() => {
    document.title = owner
      ? `${getPersonName(owner)} | Shelter Operations`
      : 'Person Profile | Shelter Operations';
  }, [owner]);

  // ==========================================
  // LOAD PROFILE
  // ==========================================

  const loadProfile = useCallback(async (showRefresh = false) => {
    if (!ownerId) {
      setError('No person ID was provided.');
      setLoading(false);
      return;
    }

    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');
      setActionError('');

      const [ownerResponse, animalResponse] = await Promise.all([
        api.get(`/shelter-operations/people/${ownerId}`),
        api.get('/shelter-operations/animals', {
          params: {
            owner_id: ownerId
          }
        })
      ]);

      const ownerData =
        ownerResponse.data?.owner ||
        ownerResponse.data;

      if (!ownerData?.id) {
        throw new Error('Person not found.');
      }

      const normalizedOwner = {
        ...ownerData,
        first_name: ownerData.first_name || '',
        last_name: ownerData.last_name || '',
        email: ownerData.email || '',
        phone: ownerData.phone || '',
        address: ownerData.address || '',
        secondary_address: ownerData.secondary_address || '',
        city: ownerData.city || '',
        county: ownerData.county || '',
        state: ownerData.state || '',
        zip_code: ownerData.zip_code || ''
      } as Owner;

      const animalRecords = animalResponse.data?.animals;

      setOwner(normalizedOwner);

      setAnimals(
        Array.isArray(animalRecords)
          ? animalRecords
          : []
      );

    } catch (err: any) {
      console.error('LOAD OWNER PROFILE ERROR:', err);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to load this person.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [ownerId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // ==========================================
  // SAVE OWNER
  // ==========================================

  const saveOwner = async (updatedOwner: Owner) => {
    if (!owner) return;

    try {
      setActionError('');
      setSuccessMessage('');

      const payload = {
        first_name: updatedOwner.first_name,
        last_name: updatedOwner.last_name,
        email: updatedOwner.email,
        phone: updatedOwner.phone,
        address: updatedOwner.address,
        secondary_address: updatedOwner.secondary_address,
        city: updatedOwner.city,
        county: updatedOwner.county,
        state: updatedOwner.state,
        zip_code: updatedOwner.zip_code
      };

      const response = await api.put(
        `/shelter-operations/people/${owner.id}`,
        payload
      );

      const savedOwner =
        response.data?.owner ||
        response.data?.data ||
        response.data;

      setOwner({
        ...owner,
        ...payload,
        ...(savedOwner?.id ? savedOwner : {})
      } as Owner);

      setEditingOwner(false);
      setSuccessMessage('Person information saved successfully.');

    } catch (err: any) {
      console.error('SAVE OWNER ERROR:', err);

      setActionError(
        err.response?.data?.message ||
        'Unable to save person information.'
      );

      throw err;
    }
  };

  // ==========================================
  // DELETE OWNER
  // ==========================================

  const onDeleteOwner = () => {
    navigate('/shelter-operations');
  };

  // ==========================================
  // DELETE ANIMAL
  // ==========================================

  const deleteAnimal = async (animalId: string) => {
    const animal = animals.find(item => item.id === animalId);

    if (!animal) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${getAnimalName(animal)}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingAnimalId(animalId);
      setActionError('');
      setSuccessMessage('');

      await api.delete(
        `/shelter-operations/animals/${animalId}`
      );

      setAnimals(prev =>
        prev.filter(item => item.id !== animalId)
      );

      setSuccessMessage('Animal deleted successfully.');

    } catch (err: any) {
      console.error('DELETE ANIMAL ERROR:', err);

      setActionError(
        err.response?.data?.message ||
        'Unable to delete animal.'
      );
    } finally {
      setDeletingAnimalId(null);
    }
  };

  // ==========================================
  // LOADING / ERROR GUARDS
  // ==========================================

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <Spinner animation="border" />
        <span className="ms-3 text-muted">
          Loading person profile...
        </span>
      </div>
    );
  }

  if (error || !owner) {
    return (
      <div className="container-fluid py-4 px-3 px-lg-4">
        <Button
          variant="link"
          className="text-decoration-none px-0 mb-3"
          onClick={() => navigate('/shelter-operations')}
        >
          <FaArrowLeft className="me-2" />
          Back to Shelter Operations
        </Button>

        <Alert variant="danger">
          {error || 'Person not found.'}
        </Alert>

        <Button
          variant="outline-primary"
          onClick={() => loadProfile()}
        >
          <FaSyncAlt className="me-2" />
          Try Again
        </Button>
      </div>
    );
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div
      style={{
        maxWidth: 1400,
        margin: '0 auto',
        padding: '1.5rem 1rem'
      }}
    >
      {/* Back Navigation */}
      <div className="mb-3">
        <Button
          variant="link"
          className="text-decoration-none px-0"
          onClick={() => navigate('/shelter-operations')}
        >
          <FaArrowLeft className="me-2" />
          Back to Shelter Operations
        </Button>
      </div>

      {/* Profile Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-3">
        <div>
          <h3 className="fw-bold mb-1">
            {getPersonName(owner)}
          </h3>

          <div className="text-muted">
            Shelter Operations Person Profile
          </div>
        </div>

        <Button
          variant="outline-secondary"
          onClick={() => loadProfile(true)}
          disabled={refreshing}
        >
          {refreshing ? (
            <Spinner
              size="sm"
              animation="border"
              className="me-2"
            />
          ) : (
            <FaSyncAlt className="me-2" />
          )}
          Refresh
        </Button>
      </div>

      {/* Feedback */}
      {actionError && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setActionError('')}
        >
          {actionError}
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

      {/* Reused Owner Card */}
      <OwnerCard
        owner={owner}
        editing={editingOwner}
        setEditing={setEditingOwner}
        saveOwner={saveOwner}
        onDeleteOwner={onDeleteOwner}
      />

      {/* Associated Animals */}
      <Card className="mb-4 shadow-sm">
        <Card.Body className="p-0">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 p-3 border-bottom">
            <div>
              <h5 className="mb-1 text-primary d-flex align-items-center gap-2">
                <FaPaw />
                Associated Animals
              </h5>

              <div className="small text-muted">
                {animals.length}{' '}
                {animals.length === 1 ? 'animal' : 'animals'} associated with this person
              </div>
            </div>

            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => loadProfile(true)}
              disabled={refreshing}
            >
              <FaSyncAlt className="me-2" />
              Refresh Animals
            </Button>
          </div>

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
                  <th className="text-end">Actions</th>
                </tr>
              </thead>

              <tbody>
                {animals.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="text-center text-muted py-5"
                    >
                      No animals are currently associated with this person.
                    </td>
                  </tr>
                ) : (
                  animals.map(animal => (
                    <tr key={animal.id}>
                      <td>
                        {formatDate(
                          animal.intake_date || animal.created_at
                        )}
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

                      <td className="text-end">
                        <Button
                          variant="outline-danger"
                          size="sm"
                          title="Delete animal"
                          disabled={deletingAnimalId === animal.id}
                          onClick={() => deleteAnimal(animal.id)}
                        >
                          {deletingAnimalId === animal.id ? (
                            <Spinner
                              size="sm"
                              animation="border"
                            />
                          ) : (
                            <FaTrash />
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>

      {/* Profile Metadata */}
      <div className="text-muted small mt-3">
        Created: {formatDate((owner as any).created_at)}
        {' · '}
        Last Updated: {formatDate((owner as any).updated_at)}
      </div>
    </div>
  );
}
