
import { Link } from 'react-router-dom';
import { Container, Button } from 'react-bootstrap';
import { FaLock, FaArrowLeft } from 'react-icons/fa';

interface ForbiddenPageProps {
  moduleName?: string;
  message?: string;
}

export default function ForbiddenPage({
  moduleName = 'this module',
  message
}: ForbiddenPageProps) {
  return (
    <Container className="py-5 text-center">
      <div className="mb-4">
        <FaLock
          size={48}
          className="text-muted"
        />
      </div>

      <h2 className="fw-bold mb-3">
        Access Denied
      </h2>

      <p className="text-muted mx-auto mb-4" style={{ maxWidth: 500 }}>
        {message || (
          <>
            Your organization does not currently have access to{' '}
            <strong>{moduleName}</strong>.
            Please contact your organization administrator for assistance.
          </>
        )}
      </p>

      <Button
        as={Link as any}
        to="/"
        variant="primary"
      >
        <FaArrowLeft className="me-2" />
        Return to Home
      </Button>
    </Container>
  );
}
