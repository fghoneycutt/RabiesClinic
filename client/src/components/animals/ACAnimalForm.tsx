
import { useState } from 'react';

import Card from 'react-bootstrap/Card';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import Select from 'react-select';

import type { AnimalDraft } from '../../types/intake';

import {
  DOG_BREEDS,
  CAT_BREEDS,
  DOG_COLORS,
  CAT_COLORS,
  DOG_PATTERNS,
  CAT_PATTERNS,
  MICROCHIP_ISSUERS,
} from '../../constants/animalOptions';

export type ACAnimalDraft = Partial<AnimalDraft> & {
  rabies_tag_number?: string | null;
  rabies_expiration_date?: string | null;
  vet?: string | null;
};

interface Props {
  animal: ACAnimalDraft;
  updateAnimal: (
    field: keyof ACAnimalDraft,
    value: any
  ) => void;
}

const formatMicrochip = (value: string) =>
  value
    .replace(/\D/g, '')
    .match(/.{1,3}/g)
    ?.join(' ') ?? '';

const unformatMicrochip = (value: string) =>
  value.replace(/\s+/g, '');

export default function ACAnimalForm({
  animal,
  updateAnimal,
}: Props) {
  const [approxBirthdate, setApproxBirthdate] = useState(() => {
    if (
      animal.age_years == null &&
      animal.age_months == null
    ) {
      return '';
    }

    let years = animal.age_years || 0;
    let months = animal.age_months || 0;

    if (months >= 12) {
      years += Math.floor(months / 12);
      months %= 12;
    }

    const today = new Date();
    today.setFullYear(today.getFullYear() - years);
    today.setMonth(today.getMonth() - months);

    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd}`;
  });

  const breedOptions =
    animal.species === 'dog'
      ? DOG_BREEDS
      : animal.species === 'cat'
        ? CAT_BREEDS
        : [];

  const colorOptions =
    animal.species === 'dog'
      ? DOG_COLORS
      : animal.species === 'cat'
        ? CAT_COLORS
        : [];

  const patternOptions =
    animal.species === 'dog'
      ? DOG_PATTERNS
      : animal.species === 'cat'
        ? CAT_PATTERNS
        : [];

  const updateApproxBirthdateFromAge = (
    years: number | null,
    months: number | null
  ) => {
    if (years === null && months === null) {
      setApproxBirthdate('');
      return;
    }

    let y = years || 0;
    let m = months || 0;

    if (m >= 12) {
      y += Math.floor(m / 12);
      m %= 12;
    }

    const today = new Date();
    today.setFullYear(today.getFullYear() - y);
    today.setMonth(today.getMonth() - m);

    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');

    setApproxBirthdate(`${yyyy}-${mm}-${dd}`);
  };

  const handleBirthdateChange = (dateString: string) => {
    setApproxBirthdate(dateString);

    if (!dateString) {
      updateAnimal('age_years', null);
      updateAnimal('age_months', null);
      return;
    }

    const birthDate = new Date(`${dateString}T00:00:00`);
    const today = new Date();

    if (birthDate > today) {
      updateAnimal('age_years', 0);
      updateAnimal('age_months', 0);
      return;
    }

    let years = today.getFullYear() - birthDate.getFullYear();
    let months = today.getMonth() - birthDate.getMonth();

    if (
      months < 0 ||
      (months === 0 && today.getDate() < birthDate.getDate())
    ) {
      years--;
      months += 12;
    }

    if (today.getDate() < birthDate.getDate()) {
      months--;
    }

    const targetYears = years >= 0 ? years : 0;
    const targetMonths = months >= 0 ? months : 0;

    if (animal.age_years !== targetYears) {
      updateAnimal('age_years', targetYears);
    }

    if (animal.age_months !== targetMonths) {
      updateAnimal('age_months', targetMonths);
    }
  };

  return (
    <Card className="mb-3">
      <Card.Body>
        {/* NAME + SPECIES */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Name</Form.Label>
              <Form.Control
                type="text"
                value={animal.name ?? ''}
                onChange={e =>
                  updateAnimal('name', e.target.value)
                }
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Species</Form.Label>
              <Form.Select
                value={animal.species ?? ''}
                onChange={e =>
                  updateAnimal(
                    'species',
                    e.target.value
                      ? e.target.value as AnimalDraft['species']
                      : null
                  )
                }
              >
                <option value=""></option>
                <option value="dog">Dog</option>
                <option value="cat">Cat</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        {/* SEX + ALTERED STATUS */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Sex</Form.Label>
              <Form.Select
                value={animal.sex ?? ''}
                onChange={e =>
                  updateAnimal(
                    'sex',
                    e.target.value
                      ? e.target.value as AnimalDraft['sex']
                      : null
                  )
                }
              >
                <option value=""></option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </Form.Select>
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Altered Status</Form.Label>
              <Form.Select
                value={
                  animal.altered_status === true
                    ? 'yes'
                    : animal.altered_status === false
                      ? 'no'
                      : ''
                }
                onChange={e => {
                  const value =
                    e.target.value === 'yes'
                      ? true
                      : e.target.value === 'no'
                        ? false
                        : null;

                  updateAnimal('altered_status', value);
                }}
              >
                <option value=""></option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        {/* BREEDS */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Primary Breed</Form.Label>
              <Select
                isClearable
                isDisabled={!animal.species}
                options={breedOptions.map(b => ({
                  value: b,
                  label: b,
                }))}
                value={
                  animal.primary_breed
                    ? {
                        value: animal.primary_breed,
                        label: animal.primary_breed,
                      }
                    : null
                }
                onChange={selected =>
                  updateAnimal(
                    'primary_breed',
                    selected?.value || ''
                  )
                }
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Secondary Breed</Form.Label>
              <Select
                isClearable
                isDisabled={!animal.species}
                options={breedOptions.map(b => ({
                  value: b,
                  label: b,
                }))}
                value={
                  animal.secondary_breed
                    ? {
                        value: animal.secondary_breed,
                        label: animal.secondary_breed,
                      }
                    : null
                }
                onChange={selected =>
                  updateAnimal(
                    'secondary_breed',
                    selected?.value || ''
                  )
                }
              />
            </Form.Group>
          </Col>
        </Row>

        {/* AGE */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Age - Years</Form.Label>
              <Form.Control
                type="number"
                min="0"
                value={animal.age_years ?? ''}
                onChange={e => {
                  const years =
                    e.target.value === ''
                      ? null
                      : Number(e.target.value);

                  updateAnimal('age_years', years);

                  updateApproxBirthdateFromAge(
                    years,
                    animal.age_months ?? null
                  );
                }}
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Age - Months</Form.Label>
              <Form.Control
                type="number"
                min="0"
                max="11"
                value={animal.age_months ?? ''}
                onChange={e => {
                  if (e.target.value === '') {
                    updateAnimal('age_months', null);

                    updateApproxBirthdateFromAge(
                      animal.age_years ?? null,
                      null
                    );

                    return;
                  }

                  const months = Number(e.target.value);

                  if (months < 0 || months > 11) {
                    return;
                  }

                  updateAnimal('age_months', months);

                  updateApproxBirthdateFromAge(
                    animal.age_years ?? null,
                    months
                  );
                }}
              />
            </Form.Group>
          </Col>
        </Row>

        {/* APPROXIMATE BIRTHDATE */}
        <Row className="mb-3">
          <Col md={12}>
            <Form.Group>
              <Form.Label>Approximate Birthdate</Form.Label>
              <Form.Control
                type="date"
                value={approxBirthdate}
                onChange={e =>
                  handleBirthdateChange(e.target.value)
                }
              />
            </Form.Group>
          </Col>
        </Row>

        {/* APPROXIMATE WEIGHT */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Approximate Weight (lbs)</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="0.01"
                value={animal.approximate_weight ?? ''}
                onChange={e =>
                  updateAnimal(
                    'approximate_weight',
                    e.target.value === ''
                      ? null
                      : Number(e.target.value)
                  )
                }
              />
            </Form.Group>
          </Col>
        </Row>

        {/* COLORS */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Primary Color</Form.Label>
              <Select
                isClearable
                isDisabled={!animal.species}
                options={colorOptions.map(c => ({
                  value: c,
                  label: c,
                }))}
                value={
                  animal.primary_color
                    ? {
                        value: animal.primary_color,
                        label: animal.primary_color,
                      }
                    : null
                }
                onChange={selected =>
                  updateAnimal(
                    'primary_color',
                    selected?.value || ''
                  )
                }
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Secondary Color</Form.Label>
              <Select
                isClearable
                isDisabled={!animal.species}
                options={colorOptions.map(c => ({
                  value: c,
                  label: c,
                }))}
                value={
                  animal.secondary_color
                    ? {
                        value: animal.secondary_color,
                        label: animal.secondary_color,
                      }
                    : null
                }
                onChange={selected =>
                  updateAnimal(
                    'secondary_color',
                    selected?.value || ''
                  )
                }
              />
            </Form.Group>
          </Col>
        </Row>

        {/* PATTERN */}
        <Form.Group className="mb-3">
          <Form.Label>Pattern</Form.Label>
          <Select
            isClearable
            isDisabled={!animal.species}
            options={patternOptions.map(p => ({
              value: p,
              label: p,
            }))}
            value={
              animal.pattern
                ? {
                    value: animal.pattern,
                    label: animal.pattern,
                  }
                : null
            }
            onChange={selected =>
              updateAnimal('pattern', selected?.value || '')
            }
          />
        </Form.Group>

        {/* MICROCHIP */}
        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Current Microchip Number</Form.Label>
              <Form.Control
                type="text"
                inputMode="numeric"
                value={formatMicrochip(
                  animal.microchip_number || ''
                )}
                onChange={e => {
                  const number = unformatMicrochip(
                    e.target.value
                  ).slice(0, 15);

                  updateAnimal('microchip_number', number);

                  if (!number) {
                    updateAnimal('microchip_issuer', null);
                  }
                }}
                onCopy={e => {
                  e.preventDefault();

                  navigator.clipboard.writeText(
                    animal.microchip_number || ''
                  );
                }}
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Microchip Issuer</Form.Label>
              <Form.Select
                value={animal.microchip_issuer || ''}
                disabled={!animal.microchip_number?.trim()}
                onChange={e =>
                  updateAnimal(
                    'microchip_issuer',
                    e.target.value || null
                  )
                }
              >
                <option value=""></option>

                {MICROCHIP_ISSUERS.map(issuer => (
                  <option key={issuer} value={issuer}>
                    {issuer}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        {/* RABIES INFORMATION */}
        <hr />

        <h5 className="mb-3">Rabies Information</h5>

        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Rabies Tag Number</Form.Label>
              <Form.Control
                type="text"
                value={animal.rabies_tag_number ?? ''}
                onChange={e =>
                  updateAnimal(
                    'rabies_tag_number',
                    e.target.value
                  )
                }
              />
            </Form.Group>
          </Col>

          <Col md={6}>
            <Form.Group>
              <Form.Label>Rabies Expiration Date</Form.Label>
              <Form.Control
                type="date"
                value={animal.rabies_expiration_date ?? ''}
                onChange={e =>
                  updateAnimal(
                    'rabies_expiration_date',
                    e.target.value
                  )
                }
              />
            </Form.Group>
          </Col>
        </Row>

        <Row className="mb-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Veterinarian</Form.Label>
              <Form.Control
                type="text"
                value={animal.vet ?? ''}
                onChange={e =>
                  updateAnimal('vet', e.target.value)
                }
              />
            </Form.Group>
          </Col>
        </Row>
      </Card.Body>
    </Card>
  );
}