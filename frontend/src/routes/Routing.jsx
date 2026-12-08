import { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DaltonismoSvgFilters from '../components/DaltonismoSvgFilters';
import BovedaSolonCanvas from '../components/BovedaSolonCanvas';
import ModalConsejoDiario from '../components/ModalConsejoDiario';
import Navbar from '../components/Navbar';
import PantallaPrimerIngreso from '../components/PantallaPrimerIngreso';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { emitirEstadoBoveda, mapearContextoANivelBoveda } from '../utils/estadoBoveda';
import PrivateRoutes from './PrivateRoutes';
import RoleRoutes from './RoleRoutes';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegistroPage from '../pages/RegistroPage';
import RecuperarPasswordPage from '../pages/RecuperarPasswordPage';
import RestablecerPasswordPage from '../pages/RestablecerPasswordPage';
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

const RUTAS_PUBLICAS_SIN_CONSEJO = new Set([
  '/',
  '/login',
  '/registro',
  '/recuperar-password',
  '/restablecer-password',
  '/legal',
  '/401',
  '/403',
  '/404',
  '/429',
]);

const RUTAS_BOVEDA_PROPIA = new Set([
  '/',
  '/login',
  '/registro',
  '/recuperar-password',
  '/restablecer-password',
  '/401',
  '/403',
  '/404',
  '/429',
]);

const RUTAS_APP_CONOCIDAS = new Set([
  '/legal',
  '/perfil',
  '/panel',
  '/cuenta',
  '/escaner',
  '/asistente',
  '/consejero',
  '/asesor',
  '/admin',
  '/auditoria',
]);

function esRutaAppConocida(pathname) {
  return RUTAS_APP_CONOCIDAS.has(pathname) || /^\/analisis\/[^/]+$/.test(pathname);
}

function SincronizadorBovedaGlobal() {
  const location = useLocation();
  const { autenticado } = useAuth();
  const { consejoDiario } = usePreferences();
  const rutaAnteriorRef = useRef(location.pathname);

  useEffect(() => {
    const pathname = location.pathname;
    const rutaCambio = rutaAnteriorRef.current !== pathname;
    rutaAnteriorRef.current = pathname;

    const usaBovedaPropia =
      RUTAS_BOVEDA_PROPIA.has(pathname) || !esRutaAppConocida(pathname);

    if (!autenticado) {
      if (usaBovedaPropia) {
        emitirEstadoBoveda({
          origen: 'global',
          soloBase: true,
          nivel: 'saludable',
        });
      } else {
        emitirEstadoBoveda({
          mode: 'app',
          origen: 'global',
          nivel: 'saludable',
          vaultLocked: false,
        });
      }
      return;
    }

    const nivelCuenta = mapearContextoANivelBoveda(consejoDiario?.estado_contexto);

    if (usaBovedaPropia) {
      emitirEstadoBoveda({
        origen: 'global',
        soloBase: true,
        nivel: nivelCuenta,
      });
      return;
    }

    if (/^\/analisis\/[^/]+$/.test(pathname) && !rutaCambio) {
      emitirEstadoBoveda({
        origen: 'global',
        soloBase: true,
        nivel: nivelCuenta,
      });
      return;
    }

    emitirEstadoBoveda({
      mode: 'app',
      origen: 'global',
      nivel: nivelCuenta,
      vaultLocked: false,
    });
  }, [autenticado, consejoDiario?.estado_contexto, location.pathname]);

  return null;
}

function GestorModalConsejoDiario() {
  const location = useLocation();
  const navigate = useNavigate();
  const { usuario, autenticado } = useAuth();
  const {
    preferencias,
    perfilBasico,
    consejoDiario,
    consejoDiarioActivo,
    bienvenidaActiva,
    esBienvenidaConsejo,
    modalConsejoAbierto,
    modoManualConsejo,
    locale,
    cerrarConsejoDiario,
    t,
  } = usePreferences();

  const enRutaPublica = RUTAS_PUBLICAS_SIN_CONSEJO.has(location.pathname);
  const abierto = Boolean(
    autenticado &&
      modalConsejoAbierto &&
      (modoManualConsejo || !enRutaPublica)
  );

  const rolActual = consejoDiarioActivo?.rol_contexto || usuario?.rol || 'deudor';
  const nombreUsuario =
    perfilBasico?.nombre_completo || usuario?.nombre_completo || usuario?.nombre || '';

  return (
    <>
      <PantallaPrimerIngreso
        abierto={abierto && esBienvenidaConsejo}
        nombreUsuario={nombreUsuario}
        rol={rolActual}
        tema={preferencias?.tema || 'dark'}
        locale={locale}
        animacionesInterfaz={preferencias?.animaciones_interfaz !== false}
        bienvenidaIndice={bienvenidaActiva?.indice ?? consejoDiario?.bienvenida_indice ?? 0}
        fechaHoy={consejoDiario?.fecha_hoy || null}
        onConfirmar={() => cerrarConsejoDiario(false)}
        onAccionSecundaria={
          rolActual === 'deudor'
            ? async () => {
                await cerrarConsejoDiario(false);
                navigate('/cuenta');
              }
            : undefined
        }
        onCerrar={() => cerrarConsejoDiario(false)}
        t={t}
      />

      <ModalConsejoDiario
        abierto={abierto && !esBienvenidaConsejo}
        consejo={consejoDiarioActivo}
        bienvenida={bienvenidaActiva}
        fechaHoy={consejoDiario?.fecha_hoy || null}
        locale={locale}
        onCerrar={cerrarConsejoDiario}
        esBienvenida={false}
        soloLecturaManual={modoManualConsejo}
        mostrarAutomatico={preferencias?.mostrar_consejo_diario !== false}
        t={t}
      />
    </>
  );
}

function RestauradorScrollRuta() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function Routing() {
  return (
    <Router>
      <RestauradorScrollRuta />
      <ManejadorEventosHttp />
      <SincronizadorBovedaGlobal />
      <DaltonismoSvgFilters />
      <BovedaSolonCanvas />
      <GestorModalConsejoDiario />
      <div className="solon-app-shell">
        <Navbar />
        <main>
          <Routes>
            {/* Rutas públicas */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/recuperar-password" element={<RecuperarPasswordPage />} />
            <Route path="/restablecer-password" element={<RestablecerPasswordPage />} />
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
