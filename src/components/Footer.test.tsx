import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { AUTOR, CONTACT_EMAIL, REPO, TUTOR } from '../data/site';
import Footer from './Footer';
import Mcp from './Mcp';
import PrivacyNotice from './PrivacyNotice';

describe('MCP', () => {
  // The server is in production since 06/11/2026 (legaldev docs/mcp/README.md).
  it('presenta las tres herramientas como algo disponible', () => {
    render(<Mcp />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Dentro de tu editor.');
    for (const t of ['analizar_proyecto', 'listar_normativas', 'consultar_obligaciones'])
      expect(screen.getAllByText(new RegExp(t)).length).toBeGreaterThan(0);
    expect(screen.getByText('Disponible desde noviembre de 2026')).toBeInTheDocument();
    expect(screen.getByText(/^LegalDev también es un servidor MCP\./)).toBeInTheDocument();
  });

  it('explica cómo pedir la clave de /mcp: con una issue en el repositorio', () => {
    render(<Mcp />);
    expect(screen.getByText(/hace falta una clave/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'abriendo una issue en el repositorio' })).toHaveAttribute(
      'href',
      `${REPO}/issues`,
    );
  });

  // Review of 21/11/2026, W6: asking in an issue shows the GitHub user to everyone.
  it('avisa de que la issue es pública y ofrece el contacto del aviso de privacidad', () => {
    const { container } = render(<Mcp />);
    expect(screen.getByText(/La issue es pública: cualquiera puede ver tu usuario de GitHub/)).toBeInTheDocument();
    const correo = screen.getByRole('link', { name: CONTACT_EMAIL! });
    expect(correo).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
    expect(screen.getByRole('link', { name: 'información de privacidad' })).toHaveAttribute('href', '#privacidad');
    // The contact is the one already published in the privacy notice, and no other.
    render(<PrivacyNotice />);
    const delAviso = Array.from(document.querySelectorAll('#privacidad a[href^="mailto:"]')).map((a) => a.getAttribute('href'));
    expect(delAviso).toEqual([`mailto:${CONTACT_EMAIL}`]);
    expect(Array.from(container.querySelectorAll('a[href^="mailto:"]')).map((a) => a.getAttribute('href'))).toEqual(delAviso);
  });

  it('sin email publicado, avisa igual y no ofrece otro contacto', () => {
    const { container } = render(<Mcp email={null} />);
    expect(screen.getByText(/La issue es pública/)).toBeInTheDocument();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(container.textContent).not.toMatch(/por correo/);
  });

  it('presenta cada herramienta con qué hace, sin un bloque de código que se desplace', () => {
    const { container } = render(<Mcp />);
    const tools = screen.getByRole('list', { name: 'Herramientas MCP' });
    expect(tools.querySelector('pre')).toBeNull();
    // The only blocks are the two orders to connect, and they wrap instead of scrolling.
    expect(container.querySelectorAll('pre')).toHaveLength(2);
    const cmd = readFileSync('src/components/Mcp.module.css', 'utf8').match(/\.cmd \{[^}]*\}/)![0];
    expect(cmd).toContain('white-space: pre-wrap');
    expect(cmd).toContain('overflow-wrap: anywhere');
    const items = within(tools).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('code')?.textContent)).toEqual([
      'analizar_proyecto',
      'listar_normativas',
      'consultar_obligaciones',
    ]);
    expect(items[2]).toHaveTextContent('sin pasar por el modelo');
  });
});

describe('pie', () => {
  it('identifica el TFG, el autor y el tutor', () => {
    render(<Footer />);
    const footer = screen.getByRole('contentinfo');
    for (const t of [AUTOR, TUTOR, 'EPI Gijón', 'Universidad de Oviedo']) expect(footer).toHaveTextContent(t);
  });

  it('rotula el disclaimer como «Aviso», sin emoji', () => {
    render(<Footer />);
    expect(screen.getByText('Aviso')).toBeInTheDocument();
    expect(screen.queryByText('Aviso legal')).not.toBeInTheDocument();
    const disclaimer = screen.getByText(/^Esta información es orientativa/);
    expect(disclaimer.textContent).not.toContain('⚠'); // taste-skill-ignore: asserts the emoji is stripped
  });

  it('muestra Gijón con la hora local', () => {
    render(<Footer />);
    expect(screen.getByText('Gijón')).toBeInTheDocument();
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it('la casilla de acción lleva al formulario', () => {
    render(<Footer />);
    expect(screen.getByRole('link', { name: /Analizar mi proyecto/ })).toHaveAttribute('href', '#demo');
  });
});

describe('privacidad', () => {
  it('informa de los tratamientos con los datos de la memoria', () => {
    render(<PrivacyNotice />);
    const notice = document.getElementById('privacidad')!;
    for (const t of [
      'interés legítimo (art. 6.1.f del RGPD)',
      'Groq',
      '30 días',
      'Hugging Face',
      'Vercel',
      'una hora',
      'AEPD',
      'Sin cookies propias ni analítica',
      'comprueba el estado del servidor al cargar la página',
    ])
      expect(notice).toHaveTextContent(t);
  });

  // Art. 20.1.a RGPD: portability needs consent or a contract as the basis; here it is legitimate interest.
  it('no anuncia la portabilidad sin más: solo «cuando proceda»', () => {
    render(<PrivacyNotice />);
    const derechos = screen.getByText('Derechos').nextElementSibling!;
    expect(derechos).toHaveTextContent('Acceso, rectificación, supresión, oposición, limitación y, cuando proceda, portabilidad');
    expect(document.getElementById('privacidad')!.textContent!.match(/portabilidad/g)).toHaveLength(1);
  });

  it('informa de lo que se trata de quien pide una clave del servidor MCP', () => {
    render(<PrivacyNotice />);
    const claves = screen.getByText('Claves del servidor MCP');
    expect(claves.tagName).toBe('DT');
    const dd = claves.nextElementSibling!;
    for (const t of [
      'tu usuario de GitHub o el dato de contacto con el que la pides',
      'la clave que te asigna',
      'aplicar el tope diario de análisis por clave',
      'poder revocarla',
      'Conserva la relación entre la clave y quien la pidió hasta que se revoque la clave',
      'solo en la memoria del servidor',
      'se envía a Groq',
      'Hugging Face',
    ])
      expect(dd).toHaveTextContent(t);
    // The digest of the key identifies nobody: it is not listed as a datum about the person.
    expect(dd).not.toHaveTextContent(/SHA-256/);
    expect(screen.getByText('Finalidad').nextElementSibling).toHaveTextContent('por clave en el servidor MCP');
    expect(screen.getByText('Datos').nextElementSibling).toHaveTextContent('«Claves del servidor MCP»');
  });

  // Review of the branch (R4): revoking the key does not take the public issue
  // down, so «hasta que se revoque la clave» is said only of what the author keeps.
  it('dice que la issue con la que se pide la clave sigue publicada en GitHub aunque se revoque', () => {
    render(<PrivacyNotice />);
    const dd = screen.getByText('Claves del servidor MCP').nextElementSibling!;
    for (const t of [
      'Si la pides en una issue, tu usuario de GitHub y lo que escribas quedan publicados en GitHub (GitHub, Inc., EE. UU.)',
      'siguen ahí aunque se revoque la clave, hasta que se borre la issue',
      'puedes pedir al responsable que la borre a través del contacto',
    ])
      expect(dd).toHaveTextContent(t);
    expect(dd.textContent!.match(/hasta que se revoque la clave/g)).toHaveLength(1);
    expect(dd).not.toHaveTextContent('Los conserva hasta que se revoque la clave');
  });

  it('dice que la comprobación del estado del servidor se repite', () => {
    render(<PrivacyNotice />);
    expect(screen.getByText('Finalidad').nextElementSibling).toHaveTextContent(
      'lo repite durante dos minutos si aún no responde',
    );
  });

  it('publica el email de contacto del autor', () => {
    render(<PrivacyNotice />);
    expect(screen.getByRole('link', { name: 'uo286277@uniovi.es' })).toHaveAttribute('href', 'mailto:uo286277@uniovi.es');
  });

  it('sin email publicado, el contacto son las issues del repositorio', () => {
    render(<PrivacyNotice email={null} />);
    expect(screen.getByRole('link', { name: 'a través de las issues del repositorio' })).toHaveAttribute(
      'href',
      `${REPO}/issues`,
    );
  });

  it('con email, el contacto es un enlace mailto', () => {
    render(<PrivacyNotice email="autor@example.org" />);
    expect(screen.getByRole('link', { name: 'autor@example.org' })).toHaveAttribute('href', 'mailto:autor@example.org');
  });

  it('se abre al llegar con #privacidad', () => {
    window.location.hash = '#privacidad';
    render(<PrivacyNotice />);
    expect(document.getElementById('privacidad')).toHaveAttribute('open');
    window.location.hash = '';
  });
});
