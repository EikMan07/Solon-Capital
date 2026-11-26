import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import PrivateRoute from './components/PrivateRoute';
import RoleRoute from './components/RoleRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegistroPage from './pages/RegistroPage';
import LegalPage from './pages/LegalPage';
import DeudorDashboardPage from './pages/DeudorDashboardPage';
import CuentaDeudorPage from './pages/CuentaDeudorPage';
import EscanerCreditoPage from './pages/EscanerCreditoPage';
import DetalleAnalisisPage from './pages/DetalleAnalisisPage';
import ConsejeroRagPage from './pages/ConsejeroRagPage';
import AsesorBandejaPage from './pages/AsesorBandejaPage';
import AdminPanelPage from './pages/AdminPanelPage';
import AuditorPanelPage from './pages/AuditorPanelPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/legal" element={<LegalPage />} />

            <Route
              path="/panel"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['deudor']}>
                    <DeudorDashboardPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />
            <Route
              path="/cuenta"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['deudor']}>
                    <CuentaDeudorPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />
            <Route
              path="/escaner"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['deudor']}>
                    <EscanerCreditoPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />
            <Route
              path="/analisis/:id"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['deudor']}>
                    <DetalleAnalisisPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />
            <Route
              path="/consejero"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['deudor']}>
                    <ConsejeroRagPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />

            <Route
              path="/asesor"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['asesor_financiero']}>
                    <AsesorBandejaPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['administrador']}>
                    <AdminPanelPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />

            <Route
              path="/auditoria"
              element={
                <PrivateRoute>
                  <RoleRoute rolesPermitidos={['auditor_gobernanza']}>
                    <AuditorPanelPage />
                  </RoleRoute>
                </PrivateRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}
