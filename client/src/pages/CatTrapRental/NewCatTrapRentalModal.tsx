
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Col,
  Form,
  ListGroup,
  Modal,
  Row,
  Spinner
} from 'react-bootstrap';

import {
  FaCheckCircle,
  FaFileSignature,
  FaUser,
  FaWarehouse
} from 'react-icons/fa';

import {
  createCatTrapRental,
  createSigningSession,
  getCatTrapRentalSettings,
  getSigningStations,
  type CatTrapRenterInformation,
  type CatTrapRentalSettings,
  type SigningStation
} from '../../api/catTrapRentals.api';

import { api } from '../../api/api';

import OwnerForm from '../../components/owner/OwnerForm';
import type { OwnerDraft } from '../../types/intake';

import {
  isValidEmail,
  isValidPhone,
  isValidZipCode
} from '../../utils/ownerValidation';

// ==========================================
// TYPES
// ==========================================

interface NewCatTrapRentalModalProps {
  show: boolean;
  onHide: () => void;
  onCreated: () => void | Promise<void>;
}

type StationWithPairing = SigningStation & {
  is_paired?: boolean;
};

interface ExistingOwner {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  secondary_address: string | null;
  city: string | null;
  county: string | null;
  state: string | null;
  zip_code: string | null;
}

// ==========================================
// HELPERS
// ==========================================

const getLocalDate = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const addDaysToDate = (dateString: string, days: number) => {
  if (!dateString) return '';

  const [year, month, day] = dateString.split('-').map(Number);

  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);

  const resultYear = date.getFullYear();
  const resultMonth = String(date.getMonth() + 1).padStart(2, '0');
  const resultDay = String(date.getDate()).padStart(2, '0');

  return `${resultYear}-${resultMonth}-${resultDay}`;
};

const formatCurrency = (
  amount: number | string | null | undefined
) => {
  return Number(amount ?? 0).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD'
  });
};

// ==========================================
// COMPONENT
// ==========================================

const NewCatTrapRentalModal = ({
  show,
  onHide,
  onCreated
}: NewCatTrapRentalModalProps) => {
  // ----------------------------------------
  // STATE
  // ----------------------------------------

  const [settings, setSettings] =
    useState<CatTrapRentalSettings | null>(null);

  const [stations, setStations] = useState<StationWithPairing[]>([]);

  const [selectedStationId, setSelectedStationId] = useState('');

  const [renterInformation, setRenterInformation] =
    useState<OwnerDraft>({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      address: '',
      secondary_address: '',
      city: '',
      county: '',
      state: 'NC',
      zip_code: ''
    });

  // Existing owner search
  const [ownerSearch, setOwnerSearch] = useState('');
  const [ownerResults, setOwnerResults] = useState<ExistingOwner[]>([]);
  const [searchingOwners, setSearchingOwners] = useState(false);
  const [ownerSearchError, setOwnerSearchError] = useState('');
  const [selectedOwnerName, setSelectedOwnerName] = useState('');

  const [quantity, setQuantity] = useState(1);
  const [rentalDate, setRentalDate] = useState(getLocalDate());
  const [expectedReturnDate, setExpectedReturnDate] = useState('');

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ----------------------------------------
  // LOAD SETTINGS AND STATIONS
  // ----------------------------------------

  useEffect(() => {
    if (!show) return;

    let cancelled = false;

    const loadInitialData = async () => {
      try {
        setLoading(true);
        setError('');
        setSuccess('');
        setSent(false);

        const [settingsResult, stationsResult] = await Promise.all([
          getCatTrapRentalSettings(),
          getSigningStations()
        ]);

        if (cancelled) return;

        setSettings(settingsResult);
        setStations(stationsResult as StationWithPairing[]);

        const today = getLocalDate();

        setRentalDate(today);

        setExpectedReturnDate(
          addDaysToDate(
            today,
            Number(settingsResult.default_rental_days || 7)
          )
        );

        setQuantity(1);

        setRenterInformation({
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          address: '',
          secondary_address: '',
          city: '',
          county: '',
          state: 'NC',
          zip_code: ''
        });

        setOwnerSearch('');
        setOwnerResults([]);
        setOwnerSearchError('');
        setSelectedOwnerName('');

        setSelectedStationId('');
      } catch (err: any) {
        console.error('Unable to initialize rental form:', err);

        if (!cancelled) {
          setError(
            err?.response?.data?.message ||
            'Unable to load rental settings and signing stations.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [show]);

  // ----------------------------------------
  // SEARCH EXISTING OWNERS
  // ----------------------------------------

  useEffect(() => {
    const search = ownerSearch.trim();

    if (!show || search.length < 2) {
      setOwnerResults([]);
      setOwnerSearchError('');
      setSearchingOwners(false);
      return;
    }

    let cancelled = false;

    const timeout = window.setTimeout(async () => {
      try {
        setSearchingOwners(true);
        setOwnerSearchError('');

        const response = await api.get('/owners', {
          params: {
            q: search
          }
        });

        if (cancelled) return;

        setOwnerResults(response.data.owners || []);
      } catch (err: any) {
        if (!cancelled) {
          console.error('Unable to search existing owners:', err);

          setOwnerResults([]);
          setOwnerSearchError(
            err?.response?.data?.message ||
            'Unable to search existing owners.'
          );
        }
      } finally {
        if (!cancelled) {
          setSearchingOwners(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [ownerSearch, show]);

  // ----------------------------------------
  // SELECT EXISTING OWNER
  // ----------------------------------------

  const handleSelectOwner = (owner: ExistingOwner) => {
    setRenterInformation({
      first_name: owner.first_name || '',
      last_name: owner.last_name || '',
      email: owner.email || '',
      phone: owner.phone || '',
      address: owner.address || '',
      secondary_address: owner.secondary_address || '',
      city: owner.city || '',
      county: owner.county || '',
      state: owner.state || 'NC',
      zip_code: owner.zip_code || ''
    });

    setSelectedOwnerName(
      [owner.first_name, owner.last_name]
        .filter(Boolean)
        .join(' ')
    );

    setOwnerSearch('');
    setOwnerResults([]);
    setOwnerSearchError('');
  };

  // ----------------------------------------
  // AVAILABLE STATIONS
  // ----------------------------------------

  const availableStations = useMemo(() => {
    return stations.filter(
      station =>
        station.is_active &&
        station.is_paired === true
    );
  }, [stations]);

  // ----------------------------------------
  // INVENTORY AND VALIDATION
  // ----------------------------------------

  const availableTraps = Number(settings?.total_traps ?? 0);

  const canSendContract =
    Boolean(settings?.rental_contract_enabled) &&
    Boolean(settings?.rental_contract?.trim()) &&
    availableTraps > 0 &&
    quantity > 0 &&
    quantity <= availableTraps &&
    Boolean(renterInformation.first_name.trim()) &&
    Boolean(renterInformation.last_name.trim()) &&
    isValidEmail(renterInformation.email) &&
    isValidPhone(renterInformation.phone) &&
    Boolean(renterInformation.address.trim()) &&
    Boolean(renterInformation.city.trim()) &&
    Boolean(renterInformation.county.trim()) &&
    Boolean(renterInformation.state.trim()) &&
    isValidZipCode(renterInformation.zip_code) &&
    Boolean(rentalDate) &&
    Boolean(expectedReturnDate) &&
    expectedReturnDate >= rentalDate &&
    Boolean(selectedStationId) &&
    availableStations.some(
      station => station.id === selectedStationId
    );

  // ----------------------------------------
  // CREATE RENTAL AND SEND CONTRACT
  // ----------------------------------------

  const handleSendToStation = async () => {
    if (!canSendContract) {
      setError(
        'Please complete all required fields, select a signing station, and check your rental details.'
      );
      return;
    }

    const selectedStation = availableStations.find(
      station => station.id === selectedStationId
    );

    if (!selectedStation) {
      setError('The selected signing station is unavailable.');
      return;
    }

    let rentalCreated = false;

    try {
      setSending(true);
      setError('');
      setSuccess('');

      const renterInformationForApi: CatTrapRenterInformation = {
        first_name: renterInformation.first_name,
        last_name: renterInformation.last_name,
        email: renterInformation.email,
        phone: renterInformation.phone,
        address: renterInformation.address,
        secondary_address: renterInformation.secondary_address,
        city: renterInformation.city,
        county: renterInformation.county,
        state: renterInformation.state,
        zip_code: renterInformation.zip_code
      };

      // ======================================
      // CREATE PENDING RENTAL
      // ======================================

      const response = await createCatTrapRental({
        renterInformation: renterInformationForApi,
        quantity,
        rentalDate,
        expectedReturnDate
      });

      if (!response.rental) {
        throw new Error(
          'The rental was created, but no rental record was returned.'
        );
      }

      rentalCreated = true;

      const rental = response.rental;

      if (!rental.rental_contract_snapshot?.trim()) {
        throw new Error(
          `Rental #${rental.id} was created, but its saved contract snapshot is missing.`
        );
      }

      // ======================================
      // CREATE SIGNING SESSION
      // ======================================

      const renterName = [
        renterInformation.first_name,
        renterInformation.last_name
      ].filter(Boolean).join(' ');

      const expiresAt = new Date(
        Date.now() + 30 * 60 * 1000
      ).toISOString();

      await createSigningSession({
        stationId: selectedStationId,
        sessionType: 'cat_trap_rental',
        sourceModule: 'cat_trap_rentals',
        sourceRecordType: 'rental',
        sourceRecordId: String(rental.id),
        expiresAt,
        documents: [
          {
            title: `Cat Trap Rental Agreement #${rental.id}`,
            documentType: 'rental_contract',
            contentFormat: 'html',
            contentText: rental.rental_contract_snapshot,
            requiresSignature: true,
            sortOrder: 0
          }
        ],
        signers: [
          {
            signerOrder: 1,
            signerRole: 'customer',
            displayName: renterName,
            email: renterInformation.email?.trim() || undefined
          }
        ]
      });

      // ======================================
      // SUCCESS
      // ======================================

      setSent(true);

      setSuccess(
        `Rental #${rental.id} has been created and its contract has been queued for ${selectedStation.name}.`
      );

      await onCreated();

    } catch (err: any) {
      console.error('Unable to create and send cat trap rental:', err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to create the rental and send its contract.';

      if (rentalCreated) {
        setError(
          `The rental was created, but the contract could not be sent to the signing station. ${message} The rental may still be pending signature and its inventory reserved.`
        );

        try {
          await onCreated();
        } catch (refreshError) {
          console.error('Unable to refresh rental list:', refreshError);
        }
      } else {
        setError(message);
      }
    } finally {
      setSending(false);
    }
  };

  // ----------------------------------------
  // CLOSE HANDLER
  // ----------------------------------------

  const handleClose = () => {
    if (sending) return;

    onHide();
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <Modal
      show={show}
      onHide={handleClose}
      size="xl"
      centered
      backdrop={sending ? 'static' : true}
      keyboard={!sending}
      scrollable
    >
      <Modal.Header closeButton={!sending}>
        <Modal.Title className="fw-bold">
          <FaFileSignature className="me-2 text-primary" />
          {sent ? 'Rental Contract Sent' : 'New Cat Trap Rental'}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body className="p-4">
        {/* LOADING */}
        {loading && (
          <div className="text-center py-5">
            <Spinner animation="border" />
            <div className="text-muted mt-3">
              Loading rental information...
            </div>
          </div>
        )}

        {!loading && (
          <>
            {/* ERROR */}
            {error && (
              <Alert
                variant="danger"
                dismissible
                onClose={() => setError('')}
              >
                {error}
              </Alert>
            )}

            {/* SUCCESS */}
            {success && (
              <Alert variant="success">
                <FaCheckCircle className="me-2" />
                {success}
              </Alert>
            )}

            {!sent && (
              <>
                {/* INVENTORY SUMMARY */}
                <Alert variant="info">
                  <div className="d-flex align-items-center gap-2">
                    <FaWarehouse />
                    <strong>
                      Available inventory: {availableTraps} trap(s)
                    </strong>
                  </div>

                  <div className="small mt-1">
                    Inventory will be reserved when the rental is created.
                    The rental becomes active after the customer signs
                    the contract on the iPad.
                  </div>
                </Alert>

                {/* CONTRACT CONFIGURATION */}
                {(
                  !settings?.rental_contract_enabled ||
                  !settings?.rental_contract?.trim()
                ) && (
                  <Alert variant="danger">
                    <strong>Rental contract not configured.</strong>
                    <div className="small mt-1">
                      Enable and configure the rental contract in Cat Trap
                      Rental Settings before creating a rental.
                    </div>
                  </Alert>
                )}

                {/* RENTER INFORMATION */}
                <h5 className="fw-bold mb-3">
                  <FaUser className="me-2 text-muted" />
                  Renter Information
                </h5>

                {/* EXISTING OWNER SEARCH */}
                <Form.Group className="mb-3">
                  <Form.Label>Search Existing Owners</Form.Label>

                  <div className="position-relative">
                    <Form.Control
                      type="search"
                      placeholder="Search by name, phone, email, or address..."
                      value={ownerSearch}
                      onChange={(e) => {
                        setOwnerSearch(e.target.value);
                        setSelectedOwnerName('');
                      }}
                      disabled={sending}
                    />

                    {searchingOwners && (
                      <div className="position-absolute top-50 end-0 translate-middle-y me-3">
                        <Spinner size="sm" />
                      </div>
                    )}
                  </div>

                  {ownerSearchError && (
                    <Alert variant="danger" className="mt-2 mb-0">
                      {ownerSearchError}
                    </Alert>
                  )}

                  {ownerResults.length > 0 && (
                    <ListGroup className="mt-2">
                      {ownerResults.map((owner) => (
                        <ListGroup.Item
                          key={owner.id}
                          action
                          onClick={() => handleSelectOwner(owner)}
                          disabled={sending}
                        >
                          <div className="fw-semibold">
                            {[owner.first_name, owner.last_name]
                              .filter(Boolean)
                              .join(' ') || 'Unnamed Owner'}
                          </div>

                          <div className="small text-muted">
                            {[owner.phone, owner.email]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>

                          <div className="small text-muted">
                            {[
                              owner.address,
                              owner.city,
                              owner.state,
                              owner.zip_code
                            ].filter(Boolean).join(', ')}
                          </div>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  )}

                  {ownerSearch.trim().length >= 2 &&
                    !searchingOwners &&
                    !ownerSearchError &&
                    ownerResults.length === 0 && (
                      <div className="text-muted small mt-2">
                        No existing owners found. You can enter a new renter
                        below.
                      </div>
                    )}
                </Form.Group>

                <OwnerForm
                  owner={renterInformation}
                  setOwner={setRenterInformation}
                />

                <hr className="my-4" />

                {/* RENTAL DETAILS */}
                <h5 className="fw-bold mb-3">
                  <FaWarehouse className="me-2 text-muted" />
                  Rental Details
                </h5>

                <Row className="g-3">
                  <Col md={4}>
                    <Form.Group>
                      <Form.Label>
                        Number of Traps <span className="text-danger">*</span>
                      </Form.Label>

                      <Form.Control
                        required
                        type="number"
                        min={1}
                        max={availableTraps}
                        value={quantity}
                        onChange={e =>
                          setQuantity(
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                      />

                      <Form.Text className="text-muted">
                        {availableTraps} currently available
                      </Form.Text>
                    </Form.Group>
                  </Col>

                  <Col md={4}>
                    <Form.Group>
                      <Form.Label>
                        Rental Date <span className="text-danger">*</span>
                      </Form.Label>

                      <Form.Control
                        required
                        type="date"
                        value={rentalDate}
                        onChange={e => {
                          setRentalDate(e.target.value);

                          if (
                            e.target.value &&
                            expectedReturnDate < e.target.value
                          ) {
                            setExpectedReturnDate(e.target.value);
                          }
                        }}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={4}>
                    <Form.Group>
                      <Form.Label>
                        Expected Return Date <span className="text-danger">*</span>
                      </Form.Label>

                      <Form.Control
                        required
                        type="date"
                        min={rentalDate}
                        value={expectedReturnDate}
                        onChange={e =>
                          setExpectedReturnDate(e.target.value)
                        }
                      />
                    </Form.Group>
                  </Col>
                </Row>

                {/* DEPOSIT SUMMARY */}
                <Alert variant="light" className="border mt-4">
                  <Row className="g-2">
                    <Col xs={6}>
                      <div className="text-muted small">
                        Deposit per rental
                      </div>
                      <div className="fw-bold">
                        {formatCurrency(settings?.deposit_amount)}
                      </div>
                    </Col>

                    <Col xs={6}>
                      <div className="text-muted small">
                        Total deposit
                      </div>
                      <div className="fw-bold">
                        {formatCurrency(
                          Number(settings?.deposit_amount ?? 0) * quantity
                        )}
                      </div>
                    </Col>
                  </Row>

                  <div className="text-muted small mt-2">
                    Deposit information is shown for reference. No payment
                    is collected through this signing workflow.
                  </div>
                </Alert>

                {/* SIGNING STATION */}
                <hr className="my-4" />

                <h5 className="fw-bold mb-3">
                  <FaFileSignature className="me-2 text-muted" />
                  Signing Station
                </h5>

                {availableStations.length === 0 ? (
                  <Alert variant="warning">
                    No active, paired signing stations are available.
                    Pair and activate an iPad before creating a rental.
                  </Alert>
                ) : (
                  <Form.Group>
                    <Form.Label>
                      Select iPad <span className="text-danger">*</span>
                    </Form.Label>

                    <Form.Select
                      value={selectedStationId}
                      onChange={e =>
                        setSelectedStationId(e.target.value)
                      }
                    >
                      <option value="">
                        Select a signing station...
                      </option>

                      {availableStations.map(station => (
                        <option key={station.id} value={station.id}>
                          {station.name}
                        </option>
                      ))}
                    </Form.Select>

                    <Form.Text className="text-muted">
                      The selected iPad will automatically receive the
                      rental contract for the customer to review and sign.
                    </Form.Text>
                  </Form.Group>
                )}

                {/* SINGLE CREATE/SEND BUTTON */}
                <div className="d-flex justify-content-end mt-4">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleSendToStation}
                    disabled={
                      !canSendContract ||
                      loading ||
                      sending
                    }
                  >
                    {sending ? (
                      <>
                        <Spinner size="sm" className="me-2" />
                        Creating Rental & Sending...
                      </>
                    ) : (
                      <>
                        <FaFileSignature className="me-2" />
                        Send Contract to iPad
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}

            {/* SUCCESS SCREEN */}
            {sent && (
              <div className="text-center py-5">
                <FaCheckCircle
                  size={56}
                  className="text-success mb-3"
                />

                <h4 className="fw-bold">Contract Sent</h4>

                <p className="text-muted mb-0">
                  The rental has been created and the contract is queued
                  for the signing station. The rental will become active
                  after the customer signs.
                </p>
              </div>
            )}
          </>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button
          variant="secondary"
          onClick={handleClose}
          disabled={sending}
        >
          {sent ? 'Done' : 'Close'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default NewCatTrapRentalModal;