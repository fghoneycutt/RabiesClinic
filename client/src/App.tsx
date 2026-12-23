
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';

import Container from 'react-bootstrap/Container';

import './App.css';

// ==========================================
// APP COMPONENTS
// ==========================================

import AppNavbar from './components/App/Navbar';
import DocumentTitle from './components/App/DocumentTitle';

// ==========================================
// AUTHENTICATION & ROUTE PROTECTION
// ==========================================

import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import RoleProtectedRoute from './auth/RoleProtectedRoute';
import ModuleProtectedRoute from './auth/ModuleProtectedRoute';

// ==========================================
// GENERAL PAGES
// ==========================================

import Home from './pages/Home';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';

// ==========================================
// USER ADMINISTRATION
// ==========================================

import AdminCreateUserPage from './pages/AdminCreateUserPage';
import AdminUserListPage from './pages/AdminUserListPage';

// ==========================================
// RABIES CLINICS
// ==========================================

import WalkinIntake from './pages/RabiesClinics/WalkinIntake';
import PublicRegistrationPage from './pages/RabiesClinics/PublicRegistrationPage';
import NextClinicRegistrationPage from './pages/RabiesClinics/NextClinicRegistrationPage';

import CreateClinic from './pages/RabiesClinics/CreateClinic';
import EditClinic from './pages/RabiesClinics/EditClinic';
import ClinicPage from './pages/RabiesClinics/ClinicPage';
import ClinicList from './pages/RabiesClinics/ClinicList';
import OwnerProfilePage from './pages/RabiesClinics/OwnerProfilePage';

// ==========================================
// FORMS & APPLICATIONS
// ==========================================

// Surrender Forms
import SurrenderForms from './pages/Forms/SurrenderForms/SurrenderForms';

// Rescue Applications
import RescueApplications from './pages/Forms/RescueGroupApplications/RescueApplications';

// Shared Form Components
import FormBuilder from './pages/Forms/FormBuilder/FormBuilder';
import FormSubmissionReview from './pages/Forms/FormSubmissionReview';

// Public Forms
import PublicSurrenderForm from './pages/Forms/PublicForms/PublicSurrenderForm';
import PublicRescueApplication from './pages/Forms/PublicForms/PublicRescueApplication';

// ==========================================
// SHELTER OPERATIONS
// ==========================================

import ShelterOperationsHome from './pages/ShelterOperations/ShelterOperationsHome';
import OwnerProfile from './pages/ShelterOperations/Owners/OwnerProfile';

// ==========================================
// ANIMAL CONTROL REPORTS
// ==========================================

import AnimalControlReportsHome from './pages/AnimalControlReports/AnimalControlReportsHome';
import BiteReport from './pages/AnimalControlReports/BiteReports/BiteReport';
import NewBiteReport from './pages/AnimalControlReports/BiteReports/NewBiteReport';
import ReviewBiteReport from './pages/AnimalControlReports/BiteReports/ReviewBiteReport';

// ==========================================
// CAT TRAP RENTALS
// ==========================================

import CatTrapRentals from './pages/CatTrapRental/CatTrapRentals';
import CatTrapRentalSettings from './pages/CatTrapRental/CatTrapRentalSettings';

// ==========================================
// LOBBY SLIDES
// ==========================================

import LobbySlides from './pages/LobbySlides/LobbySlides';

// ==========================================
// SIGNING STATION
// ==========================================

import SigningSessions from './pages/SigningPages/SigningSessions';
import SigningStation from './pages/SigningPages/SigningStation';

// ==========================================
// PLATFORM ADMINISTRATION
// ==========================================

import PlatformAdminPage from './pages/PlatformAdmin/PlatformAdminPage';

// ==========================================
// APP LAYOUT
// ==========================================

function AppLayout() {
  const location = useLocation();

  const isSigningStation =
    location.pathname === '/signing-station';

  const hideNavbar =
    isSigningStation ||
    location.pathname === '/register/next-clinic' ||
    /^\/clinics\/[^/]+\/register$/.test(location.pathname) ||
    location.pathname.startsWith('/surrender/') ||
    location.pathname.startsWith('/rescue/');

  return (
    <>
      {/* Global browser tab title management */}
      <DocumentTitle />

      {/* Navigation */}
      {!hideNavbar && <AppNavbar />}

      {/* Main page content */}
      <Container
        fluid={isSigningStation}
        className={isSigningStation ? 'p-0' : 'py-4'}
      >
        <Routes>

          {/* ====================================== */}
          {/* PUBLIC ROUTES */}
          {/* ====================================== */}

          {/* Authentication */}
          <Route
            path="/login"
            element={<LoginPage />}
          />

          {/* Public Clinic Registration */}
          <Route
            path="/register/next-clinic"
            element={<NextClinicRegistrationPage />}
          />

          <Route
            path="/clinics/:id/register"
            element={<PublicRegistrationPage />}
          />

          {/* Organization-Specific Public Forms */}
          <Route
            path="/surrender/:organizationSlug/:slug"
            element={<PublicSurrenderForm />}
          />

          <Route
            path="/rescue/:organizationSlug/:slug"
            element={<PublicRescueApplication />}
          />

          {/* Dedicated iPad Signing Station */}
          <Route
            path="/signing-station"
            element={<SigningStation />}
          />


          {/* ====================================== */}
          {/* PROTECTED ROUTES */}
          {/* ====================================== */}

          <Route element={<ProtectedRoute />}>

            {/* General */}
            <Route
              path="/"
              element={<Home />}
            />


            {/* ---------------------------------- */}
            {/* RABIES CLINICS */}
            {/* ---------------------------------- */}

            <Route
              path="/clinic-list"
              element={<ClinicList />}
            />

            <Route
              path="/clinics/new"
              element={<CreateClinic />}
            />

            <Route
              path="/clinics/:id/edit"
              element={<EditClinic />}
            />

            <Route
              path="/clinics/:id"
              element={<ClinicPage />}
            />

            <Route
              path="/clinics/:id/intake"
              element={<WalkinIntake />}
            />

            <Route
              path="/clinics/:clinicId/owners/:ownerId"
              element={<OwnerProfilePage />}
            />


            {/* ---------------------------------- */}
            {/* USER ADMINISTRATION */}
            {/* ---------------------------------- */}

            <Route
              path="/admin/create-users"
              element={<AdminCreateUserPage />}
            />

            <Route
              path="/admin/users"
              element={<AdminUserListPage />}
            />


            {/* ---------------------------------- */}
            {/* SURRENDER FORMS */}
            {/* ---------------------------------- */}

            <Route
              path="/surrender-forms"
              element={<SurrenderForms />}
            />

            <Route
              path="/forms/:id/edit"
              element={<FormBuilder />}
            />

            <Route
              path="/surrender-submissions/:id"
              element={<FormSubmissionReview />}
            />


            {/* ---------------------------------- */}
            {/* RESCUE GROUP APPLICATIONS */}
            {/* ---------------------------------- */}

            <Route
              path="/rescue-applications"
              element={<RescueApplications />}
            />

            <Route
              path="/rescue-submissions/:id"
              element={<FormSubmissionReview />}
            />


            {/* ---------------------------------- */}
            {/* LOBBY SLIDES */}
            {/* ---------------------------------- */}

            <Route
              path="/lobby-slides"
              element={<LobbySlides />}
            />


            {/* ---------------------------------- */}
            {/* SHELTER OPERATIONS */}
            {/* ---------------------------------- */}

            <Route
              element={
                <ModuleProtectedRoute
                  module="shelter_operations"
                  moduleName="Shelter Operations"
                />
              }
            >
              <Route
                path="/shelter-operations"
                element={<ShelterOperationsHome />}
              />

               <Route
                  path="/shelter-operations/people/:ownerId"
                  element={<OwnerProfile />}
                />
            </Route>

            {/* ---------------------------------- */}
            {/* ANIMAL CONTROL REPORTS */}
            {/* ---------------------------------- */}

            <Route
              element={
                <ModuleProtectedRoute
                  module="animal_control_reports"
                  moduleName="Animal Control Reports"
                />
              }
            >
              <Route
                path="/animal-control-reports"
                element={<AnimalControlReportsHome />}
              />
              <Route
                path="/animal-control-reports/bite-reports"
                element={<BiteReport />}
              />
              <Route
                path="/bite-report-submissions/new"
                element={<NewBiteReport />}
              />
              <Route
                path="/bite-report-submissions/:id"
                element={<ReviewBiteReport />}
              />
            </Route>


            {/* ---------------------------------- */}
            {/* CAT TRAP RENTALS */}
            {/* ---------------------------------- */}

            <Route
              path="/cat-trap-rentals"
              element={<CatTrapRentals />}
            />

            <Route
              path="/cat-trap-rentals/settings"
              element={<CatTrapRentalSettings />}
            />


            {/* ---------------------------------- */}
            {/* SIGNING SESSION MANAGEMENT */}
            {/* ---------------------------------- */}

            <Route
              path="/signing-sessions"
              element={<SigningSessions />}
            />


            {/* ---------------------------------- */}
            {/* PLATFORM ADMINISTRATION */}
            {/* ---------------------------------- */}

            <Route element={<RoleProtectedRoute requirePlatformAdmin />}>
              <Route
                path="/platform-admin"
                element={<PlatformAdminPage />}
              />
            </Route>


            {/* ---------------------------------- */}
            {/* NOT FOUND */}
            {/* ---------------------------------- */}

            {/* Logged-in users get actual 404 page */}
            <Route
              path="*"
              element={<NotFoundPage />}
            />

          </Route>


          {/* ====================================== */}
          {/* UNAUTHENTICATED FALLBACK */}
          {/* ====================================== */}

          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />

        </Routes>
      </Container>
    </>
  );
}


// ==========================================
// APP ENTRY POINT
// ==========================================

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </BrowserRouter>
  );
}