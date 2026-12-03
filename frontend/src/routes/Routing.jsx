import { useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DaltonismoSvgFilters from '../components/DaltonismoSvgFilters';
import BovedaSolonCanvas from '../components/BovedaSolonCanvas';
import Navbar from '../components/Navbar';
import PrivateRoutes from './PrivateRoutes';
import RoleRoutes from './RoleRoutes';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegistroPage from '../pages/RegistroPage';
import LegalPage from '../pages/LegalPage';
import DeudorDashboardPage from '../pages/DeudorDashboardPage';
import CuentaDeudorPage from '../pages/CuentaDeudorPage';
import EscanerCreditoPage from '../pages/EscanerCreditoPage';
import DetalleAnalisisPage from '../pages/DetalleAnalisisPage';
import AsistenteFinancieroPage from '../pages/AsistenteFinancieroPage';
import ConsejeroRagPage from '../pages/ConsejeroRagPage';
import AsesorBandejaPage from '../pages/AsesorBandejaPage';
import AdminPanelPage from '../pages/AdminPanelPage';
import AuditorPanelPage from '../pages/AuditorPanelPage';
import PerfilUsuarioPage from '../pages/PerfilUsuarioPage';
import Error401Page from '../pages/Error401Page';
import Error403Page from '../pages/Error403Page';
import Error404Page from '../pages/Error404Page';
import Error429Page from '../pages/Error429Page';

function ManejadorEventosHttp() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const manejarSesionExpirada = (ev) => {
      if (location.pathname === '/401' || location.pathname === '/login') {
        return;
      }
      const detail = ev?.detail || {};
      navigate('/401', {
        replace: true,
        state: {
          motivo: detail.motivo || 'expirada',
          from: detail.from || null,
        },
      });
    };

    const manejarLimiteSolicitudes = (ev) => {
      if (location.pathname === '/429') {
        return;
      }
      const detail = ev?.detail || {};
      navigate('/429', {
        state: {
          retryAfter: detail.retryAfter,
          rutaOrigen: detail.rutaOrigen || `${location.pathname}${location.search}`,
        },
      });
    };

    window.addEventListener('solon:session-expired', manejarSesionExpirada);
    window.addEventListener('solon:http-429', manejarLimiteSolicitudes);

    return () => {
      window.removeEventListener('solon:session-expired', manejarSesionExpirada);
      window.removeEventListener('solon:http-429', manejarLimiteSolicitudes);
    };
  }, [location.pathname, location.search, navigate]);

  return null;
}

export default function Routing() {
  return (
    <Router>
      <ManejadorEventosHttp />
      <DaltonismoSvgFilters />
      <BovedaSolonCanvas />
      <div className="solon-app-shell">
        <Navbar />
        <main>
          <Routes>
            {/* Rutas públicas */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/legal" element={<LegalPage />} />
            <Route path="/401" element={<Error401Page />} />
            <Route path="/403" element={<Error403Page />} />
            <Route path="/404" element={<Error404Page />} />
            <Route path="/429" element={<Error429Page />} />

            {/* Rutas privadas */}
            <Route element={<PrivateRoutes />}>
              <Route path="/perfil" element={<PerfilUsuarioPage />} />

              <Route element={<RoleRoutes rolesPermitidos={['deudor']} />}>
                <Route path="/panel" element={<DeudorDashboardPage />} />
                <Route path="/cuenta" element={<CuentaDeudorPage />} />
                <Route path="/escaner" element={<EscanerCreditoPage />} />
                <Route path="/analisis/:id" element={<DetalleAnalisisPage />} />
                <Route path="/asistente" element={<AsistenteFinancieroPage />} />
                <Route path="/consejero" element={<ConsejeroRagPage />} />
              </Route>

              <Route element={<RoleRoutes rolesPermitidos={['asesor_financiero']} />}>
                <Route path="/asesor" element={<AsesorBandejaPage />} />
              </Route>

              <Route element={<RoleRoutes rolesPermitidos={['administrador']} />}>
                <Route path="/admin" element={<AdminPanelPage />} />
              </Route>

              <Route element={<RoleRoutes rolesPermitidos={['auditor_gobernanza']} />}>
                <Route path="/auditoria" element={<AuditorPanelPage />} />
              </Route>
            </Route>

            {/* Comodín */}
            <Route path="*" element={<Error404Page />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
