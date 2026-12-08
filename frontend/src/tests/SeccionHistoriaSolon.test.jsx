import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SeccionHistoriaSolon from '../components/SeccionHistoriaSolon';
import { traducir } from '../i18n';

describe('SeccionHistoriaSolon', () => {
  it('renderiza titulo, cita, tres hitos y retrato oscuro en espanol', () => {
    const t = (clave) => traducir('es', clave);
    const { container } = render(<SeccionHistoriaSolon tema="dark" t={t} />);

    expect(
      screen.getByRole('heading', { level: 2, name: traducir('es', 'landing.historiaSolon.titulo') })
    ).toBeTruthy();

    expect(screen.getByText(/Escribí leyes iguales para el humilde/i)).toBeTruthy();
    expect(screen.getByText(/Solón de Atenas, Fragmento 36/i)).toBeTruthy();

    expect(screen.getByText('01')).toBeTruthy();
    expect(screen.getByText('02')).toBeTruthy();
    expect(screen.getByText('03')).toBeTruthy();
    expect(screen.getByText(traducir('es', 'landing.historiaSolon.hitos.01.titulo'))).toBeTruthy();
    expect(screen.getByText(traducir('es', 'landing.historiaSolon.hitos.02.titulo'))).toBeTruthy();
    expect(screen.getByText(traducir('es', 'landing.historiaSolon.hitos.03.titulo'))).toBeTruthy();

    const imagen = screen.getByRole('img', {
      name: traducir('es', 'landing.historiaSolon.bustoAlt'),
    });
    expect(imagen.getAttribute('src')).toMatch(/solon-busto-oscuro/);
    expect(imagen.getAttribute('loading')).toBe('lazy');
    expect(imagen.getAttribute('decoding')).toBe('async');
    expect(container.querySelectorAll('circle').length).toBe(0);
  });

  it('alterna al busto claro en tema light y traduce en ingles', () => {
    const tEn = (clave) => traducir('en', clave);
    render(<SeccionHistoriaSolon tema="light" t={tEn} />);

    expect(
      screen.getByRole('heading', { level: 2, name: traducir('en', 'landing.historiaSolon.titulo') })
    ).toBeTruthy();
    expect(screen.getByText(/I wrote laws alike for the humble/i)).toBeTruthy();
    expect(screen.getByText(/Solón of Athens, Fragment 36/i)).toBeTruthy();

    const imagen = screen.getByRole('img', {
      name: traducir('en', 'landing.historiaSolon.bustoAlt'),
    });
    expect(imagen.getAttribute('src')).toMatch(/solon-busto-claro/);
  });

  it('mantiene pureza presentacional sin llamadas de red, circulos ni backdrop-filter', () => {
    const ruta = resolve(process.cwd(), 'src/components/SeccionHistoriaSolon.jsx');
    const fuente = readFileSync(ruta, 'utf8');

    expect(fuente).not.toMatch(/from\s+['"][^'"]*(services|pages)\//);
    expect(fuente).not.toMatch(/\b(fetch|apiFetch)\b/);
    expect(fuente).not.toMatch(/<circle\b/);
    expect(fuente).not.toMatch(/backdrop-filter/i);
  });
});
