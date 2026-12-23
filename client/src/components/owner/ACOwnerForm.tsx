
import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';

import { STATES_AND_PROVINCES } from '../../constants/states';

import {
  isValidEmail,
  isValidPhone,
  isValidZipCode,
} from '../../utils/ownerValidation';

import PhoneNumberInput from '../input/PhoneNumberInput';

export interface ACOwnerDraft {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  secondary_address: string;
  city: string;
  county: string;
  state: string;
  zip_code: string;
  date_of_birth: string;
  gender: string;
  race: string;
}

interface Props {
  owner: ACOwnerDraft;
  setOwner: Dispatch<SetStateAction<ACOwnerDraft>>;
}

export default function ACOwnerForm({
  owner,
  setOwner,
}: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const update = (
    field: keyof ACOwnerDraft,
    value: string
  ) => {
    setOwner(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({
      ...prev,
      [field]: true,
    }));
  };

  const handleZipChange = (value: string) => {
    const numbersOnly = value
      .replace(/\D/g, '')
      .slice(0, 5);

    update('zip_code', numbersOnly);
  };

  const emailInvalid =
    !!owner.email?.trim() &&
    !isValidEmail(owner.email);

  const phoneInvalid =
    !!owner.phone?.trim() &&
    !isValidPhone(owner.phone);

  const zipInvalid =
    !!owner.zip_code?.trim() &&
    !isValidZipCode(owner.zip_code);

  return (
    <Form>
      {/* FIRST + LAST NAME */}
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>
              First Name
            </Form.Label>

            <Form.Control
              type="text"
              value={owner.first_name || ''}
              onChange={e =>
                update('first_name', e.target.value)
              }
              onBlur={() => handleBlur('first_name')}
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>
              Last Name
            </Form.Label>

            <Form.Control
              type="text"
              value={owner.last_name || ''}
              onChange={e =>
                update('last_name', e.target.value)
              }
              onBlur={() => handleBlur('last_name')}
            />
          </Form.Group>
        </Col>
      </Row>

      {/* DATE OF BIRTH + GENDER */}
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>
              Date of Birth
            </Form.Label>

            <Form.Control
              type="date"
              value={owner.date_of_birth || ''}
              onChange={e =>
                update('date_of_birth', e.target.value)
              }
              onBlur={() => handleBlur('date_of_birth')}
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>
              Gender
            </Form.Label>

            <Form.Control
              type="text"
              value={owner.gender || ''}
              onChange={e =>
                update('gender', e.target.value)
              }
              onBlur={() => handleBlur('gender')}
            />
          </Form.Group>
        </Col>
      </Row>

      {/* RACE */}
      <Form.Group className="mb-3">
        <Form.Label>
          Race
        </Form.Label>

        <Form.Control
          type="text"
          value={owner.race || ''}
          onChange={e =>
            update('race', e.target.value)
          }
          onBlur={() => handleBlur('race')}
        />
      </Form.Group>

      {/* EMAIL + PHONE */}
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>
              Email
            </Form.Label>

            <Form.Control
              type="email"
              value={owner.email || ''}
              onChange={e =>
                update('email', e.target.value)
              }
              onBlur={() => handleBlur('email')}
              isInvalid={touched.email && emailInvalid}
            />

            <Form.Control.Feedback type="invalid">
              Please enter a valid email address.
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col
          md={6}
          className="d-flex flex-column justify-content-start mt-3 mt-md-0"
        >
          <Form.Group>
            <Form.Label>
              Phone Number
            </Form.Label>

            <PhoneNumberInput
              value={owner.phone || ''}
              onChange={value => update('phone', value)}
              onBlur={() => handleBlur('phone')}
              isInvalid={touched.phone && phoneInvalid}
            />

            {touched.phone && phoneInvalid && (
              <div className="invalid-feedback d-block">
                Please enter a valid 10-digit phone number.
              </div>
            )}
          </Form.Group>
        </Col>
      </Row>

      {/* ADDRESS */}
      <Form.Group className="mb-3">
        <Form.Label>
          Street Address 1
        </Form.Label>

        <Form.Control
          type="text"
          value={owner.address || ''}
          onChange={e =>
            update('address', e.target.value)
          }
          onBlur={() => handleBlur('address')}
        />
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>
          Street Address 2
        </Form.Label>

        <Form.Control
          type="text"
          value={owner.secondary_address || ''}
          placeholder="Apartment, suite, unit, building, etc."
          onChange={e =>
            update('secondary_address', e.target.value)
          }
        />
      </Form.Group>

      {/* CITY + COUNTY */}
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>
              City
            </Form.Label>

            <Form.Control
              type="text"
              value={owner.city || ''}
              onChange={e =>
                update('city', e.target.value)
              }
              onBlur={() => handleBlur('city')}
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>
              County
            </Form.Label>

            <Form.Control
              type="text"
              value={owner.county || ''}
              onChange={e =>
                update('county', e.target.value)
              }
              onBlur={() => handleBlur('county')}
            />
          </Form.Group>
        </Col>
      </Row>

      {/* STATE + ZIP */}
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>
              State / Province
            </Form.Label>

            <Form.Select
              value={owner.state || ''}
              onChange={e =>
                update('state', e.target.value)
              }
              onBlur={() => handleBlur('state')}
            >
              <option value="">Select a state or province</option>

              {STATES_AND_PROVINCES.map(state => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>
              ZIP Code
            </Form.Label>

            <Form.Control
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={owner.zip_code || ''}
              onChange={e =>
                handleZipChange(e.target.value)
              }
              onBlur={() => handleBlur('zip_code')}
              isInvalid={touched.zip_code && zipInvalid}
            />

            <Form.Control.Feedback type="invalid">
              Please enter a valid 5-digit ZIP code.
            </Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>
    </Form>
  );
}