
import { Navigate, Outlet } from 'react-router-dom';

import { useAuth } from './AuthContext';
import ForbiddenPage from './ForbiddenPage';

interface ModuleProtectedRouteProps {
  module: string;
  moduleName?: string;
}

export default function ModuleProtectedRoute({
  module,
  moduleName
}: ModuleProtectedRouteProps) {
  const {
    user,
    loading,
    isPlatformAdmin,
    enabledModules,
    selectedOrganization,
    organizationsLoading
  } = useAuth();

  if (loading) {
    return <p className="text-center py-5">Loading...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Platform admins must select an organization first.
  if (isPlatformAdmin) {
    if (organizationsLoading) {
      return <p className="text-center py-5">Loading organizations...</p>;
    }

    if (!selectedOrganization) {
      return (
        <ForbiddenPage
          moduleName={moduleName || module}
          message="Please select an organization from the organization selector before accessing its modules."
        />
      );
    }
  }

  // Check whether the active organization has this module enabled.
  if (!enabledModules.includes(module)) {
    return (
      <ForbiddenPage
        moduleName={moduleName || module}
      />
    );
  }

  return <Outlet />;
}
