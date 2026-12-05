
import { useState, useEffect } from 'react';

import {
  Container,
  Nav
} from 'react-bootstrap';

import {
  FaPaw,
  FaUsers,
  FaThLarge
} from 'react-icons/fa';

import ShelterAnimalsTab from './components/ShelterAnimalsTab';
import ShelterPeopleTab from './components/ShelterPeopleTab';
import ShelterVisualTab from './components/ShelterVisualTab';

type ActiveTab = 'animals' | 'people' | 'visual';

interface ShelterOperationsHomeProps {
  organizationName?: string;
}

export default function ShelterOperationsHome({
  organizationName = 'Your Organization'
}: ShelterOperationsHomeProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('animals');

  useEffect(() => {
    document.title = 'Shelter Operations';
  }, []);

  return (
    <Container fluid className="py-4 px-3 px-lg-4">

      {/* Page Header */}
      <div className="mb-4">
        <h2 className="fw-bold mb-1">{organizationName}</h2>

        <div className="text-muted">
          Shelter Operations
        </div>
      </div>

      {/* Navigation */}
      <Nav
        variant="tabs"
        activeKey={activeTab}
        onSelect={(key) => {
          if (key) setActiveTab(key as ActiveTab);
        }}
        className="mb-4"
      >
        <Nav.Item>
          <Nav.Link
            eventKey="animals"
            className="d-flex align-items-center gap-2"
          >
            <FaPaw />
            Animals
          </Nav.Link>
        </Nav.Item>

        <Nav.Item>
          <Nav.Link
            eventKey="people"
            className="d-flex align-items-center gap-2"
          >
            <FaUsers />
            People
          </Nav.Link>
        </Nav.Item>

        <Nav.Item>
          <Nav.Link
            eventKey="visual"
            className="d-flex align-items-center gap-2"
          >
            <FaThLarge />
            Visual Shelter
          </Nav.Link>
        </Nav.Item>
      </Nav>

      {/* Tab Content */}
      {activeTab === 'animals' && (
        <ShelterAnimalsTab />
      )}

      {activeTab === 'people' && (
        <ShelterPeopleTab />
      )}

      {activeTab === 'visual' && (
        <ShelterVisualTab />
      )}

    </Container>
  );
}
