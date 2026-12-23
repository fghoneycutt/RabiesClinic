
import { useEffect } from 'react';

import {
  Container,
  Row,
  Col,
  Card,
  Badge
} from 'react-bootstrap';

import { Link } from 'react-router-dom';

type ReportDefinition = {
  key: string;
  title: string;
  description: string;
  icon: string;
  status: 'available' | 'coming-soon';
  path?: string;
};

const reports: ReportDefinition[] = [
  {
    key: 'bite-report',
    title: 'Bite Report',
    description:
      'Document animal bite incidents, identify involved parties and animals, and record details of the incident.',
    icon: 'bi bi-clipboard2-pulse',
    status: 'available',
    path: '/animal-control-reports/bite-report'
  },
  {
    key: 'animal-exposure-report',
    title: 'Animal Exposure Report',
    description:
      'Document incidents involving an animal exposed to a potentially dangerous or infectious animal.',
    icon: 'bi bi-shield-exclamation',
    status: 'coming-soon'
  },
  {
    key: 'exposure-report',
    title: 'Exposure Report',
    description:
      'Record exposure incidents involving people and animals, including relevant incident and contact information.',
    icon: 'bi bi-person-exclamation',
    status: 'coming-soon'
  },
  {
    key: 'dangerous-dog-investigation',
    title: 'Dangerous Dog Investigation Report',
    description:
      'Document investigations, findings, involved parties, and relevant information concerning potentially dangerous dogs.',
    icon: 'bi bi-search',
    status: 'coming-soon'
  }
];

function AnimalControlReportsHome() {
  useEffect(() => {
    document.title = 'Animal Control Reports';
  }, []);

  return (
    <Container className="py-4 py-md-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4">
        <div>
          <h1 className="mb-2">
            <i className="bi bi-clipboard2-pulse text-primary me-2" />
            Animal Control Reports
          </h1>

          <p className="text-muted mb-0">
            Create and manage reports documenting animal control incidents
            and investigations.
          </p>
        </div>

        <Link
          to="/"
          className="btn btn-outline-secondary mt-3 mt-md-0"
        >
          <i className="bi bi-arrow-left me-2" />
          Back to Home
        </Link>
      </div>

      <hr className="mb-4" />

      <div className="mb-4">
        <h5 className="mb-1">Available Report Types</h5>
        <p className="text-muted">
          Select a report type to get started. Additional reports and
          functionality will be added as the module develops.
        </p>
      </div>

      <Row className="g-4">
        {reports.map(report => (
          <Col key={report.key} xs={12} md={6}>
            <Card className="h-100 shadow-sm">
              <Card.Body className="p-4 d-flex flex-column">
                <div className="d-flex align-items-start justify-content-between mb-3">
                  <div>
                    <i className={`${report.icon} fs-1 text-primary`} />
                  </div>

                  {report.status === 'available' ? (
                    <Badge bg="success">
                      Available
                    </Badge>
                  ) : (
                    <Badge bg="secondary">
                      Coming Soon
                    </Badge>
                  )}
                </div>

                <Card.Title>{report.title}</Card.Title>

                <Card.Text className="text-muted">
                  {report.description}
                </Card.Text>

                <div className="mt-auto pt-3">
                  {report.status === 'available' && report.path ? (
                    <Link
                      to={report.path}
                      className="btn btn-primary"
                    >
                      <i className="bi bi-arrow-right-circle me-2" />
                      Open Bite Report
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      disabled
                    >
                      <i className="bi bi-clock me-2" />
                      Coming Soon
                    </button>
                  )}
                </div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>
    </Container>
  );
}

export default AnimalControlReportsHome;