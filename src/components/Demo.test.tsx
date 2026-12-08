import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import { EJEMPLO } from '../data/example';
import { useAnalysis } from '../hooks/useAnalysis';
import type { HealthView } from '../hooks/useHealth';
import { buildPayload, DEFAULT_VALUES } from '../lib/payload';
import Demo from './Demo';

function Harness({ health = { state: 'online', chunks: 13756 } }: { health?: HealthView }) {
  const analysis = useAnalysis();
  const s = analysis.state;
  return (
    <>
      <Demo analysis={analysis} health={health} />
      <div data-testid="estado">
        {s.kind}
        {s.kind === 'success' && s.ejemplo ? ':ejemplo' : ''}
        {s.kind === 'error' ? `:${s.message}` : ''}
      </div>
    </>
  );
}

function pendingFetch() {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => new Promise<Response>(() => {}));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

it('es_empresa deshabilita y desmarca colegiado', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const colegiado = screen.getByLabelText('¿Ingeniero informático colegiado (CCII)?');
  await user.click(colegiado);
  expect(colegiado).toBeChecked();
  await user.click(screen.getByLabelText('¿Es una empresa?'));
  expect(colegiado).toBeDisabled();
  expect(colegiado).not.toBeChecked();
});

it('tipo de IA solo aparece con usa_ia', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  expect(screen.queryByLabelText('Tipo de IA')).not.toBeInTheDocument();
  await user.click(screen.getByLabelText('¿Usa inteligencia artificial?'));
  expect(screen.getByLabelText('Tipo de IA')).toBeInTheDocument();
});

it('incluye los valores nuevos del enum', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  // C-36: art. 9.1 RGPD only makes biometric data special when they identify a person.
  expect(screen.getByLabelText('biométricos para identificar a una persona')).toBeInTheDocument();
  await user.click(screen.getByLabelText('¿Usa inteligencia artificial?'));
  const tipo = screen.getByLabelText('Tipo de IA');
  expect(within(tipo).getByRole('option', { name: 'Visión' })).toBeInTheDocument();
  expect(within(tipo).getByRole('option', { name: 'Otro' })).toBeInTheDocument();
});

it('la etiqueta larga de biométricos sigue enviando el valor del enum', async () => {
  const user = userEvent.setup();
  const fetchMock = pendingFetch();
  render(<Harness />);
  await user.type(screen.getByLabelText('Descripción breve'), 'Control de acceso por huella');
  await user.click(screen.getByLabelText('biométricos para identificar a una persona'));
  await user.click(screen.getByRole('button', { name: 'Analizar proyecto' }));
  const body = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
  expect(body.tipos_datos_personales).toEqual(['biometricos']);
});

it('sin tocar nada envía el payload actual', async () => {
  const user = userEvent.setup();
  const fetchMock = pendingFetch();
  render(<Harness />);
  await user.type(screen.getByLabelText('Descripción breve'), 'Tienda online de cerámica');
  await user.click(screen.getByRole('button', { name: 'Analizar proyecto' }));
  const body = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
  expect(body).toEqual(buildPayload({ ...DEFAULT_VALUES, descripcion_breve: 'Tienda online de cerámica' }));
});

it('«Más detalles» está cerrado y contiene los 7 campos', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const toggle = screen.getByRole('button', { name: 'Más detalles' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByLabelText('¿Tiene usuarios registrados?')).not.toBeInTheDocument();
  await user.click(toggle);
  for (const label of [
    '¿Tiene usuarios registrados?',
    '¿Es de acceso público?',
    '¿Tiene usuarios menores de edad?',
    '¿Tiene usuarios en la UE?',
    '¿Transfiere datos a terceros?',
    '¿Publica contenido digital?',
    'Monetización',
  ]) {
    expect(screen.getByLabelText(label)).toBeInTheDocument();
  }
  expect(screen.getByLabelText('¿Tiene usuarios registrados?')).toBeChecked();
  expect(screen.getByLabelText('¿Tiene usuarios en la UE?')).toBeChecked();
});

it('deshabilita el botón mientras carga y no duplica la petición', async () => {
  const user = userEvent.setup();
  const fetchMock = pendingFetch();
  render(<Harness />);
  const button = screen.getByRole('button', { name: 'Analizar proyecto' });
  await user.click(button);
  await user.click(button);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
});

it('cargar el ejemplo aborta el análisis en curso', async () => {
  const user = userEvent.setup();
  let resolve!: (r: Response) => void;
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => new Promise<Response>((r) => (resolve = r)));
  vi.stubGlobal('fetch', fetchMock);
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: 'Analizar proyecto' }));
  await user.click(screen.getByRole('button', { name: '¿Sin tiempo? Mira un informe real' }));
  expect((fetchMock.mock.calls[0][1]!.signal as AbortSignal).aborted).toBe(true);
  expect(screen.getByTestId('estado')).toHaveTextContent('success:ejemplo');
  await act(async () => {
    resolve(new Response(JSON.stringify({ respuesta_completa: 'tarde', normativas_detectadas: [], chunks_utilizados: 0 })));
  });
  expect(screen.getByTestId('estado')).toHaveTextContent('success:ejemplo');
});

it('el ejemplo rellena el formulario', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: '¿Sin tiempo? Mira un informe real' }));
  expect(screen.getByLabelText('Descripción breve')).toHaveValue(EJEMPLO.entrada.descripcion_breve);
  expect(screen.getByLabelText('¿Usa cookies?')).toBeChecked();
});

it('si el ejemplo cambia respuestas de «Más detalles», las deja a la vista', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: '¿Sin tiempo? Mira un informe real' }));
  expect(screen.getByRole('button', { name: 'Más detalles' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByLabelText('¿Es de acceso público?')).toBeChecked();
});

it('muestra el mensaje de error de la API', async () => {
  const user = userEvent.setup();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 429 })));
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: 'Analizar proyecto' }));
  expect(await screen.findByTestId('estado')).toHaveTextContent(
    'error:Demasiadas consultas: espera un minuto y vuelve a intentarlo.',
  );
});

describe('línea de estado', () => {
  it('online', () => {
    render(<Harness health={{ state: 'online', chunks: 13756 }} />);
    expect(screen.getByRole('status')).toHaveTextContent('13.756 fragmentos de 22 textos');
  });
  it('online por un análisis con éxito, sin el dato de /health: no inventa los fragmentos', () => {
    render(<Harness health={{ state: 'online', chunks: null }} />);
    expect(screen.getByRole('status')).toHaveTextContent(/^Servidor activo\. Un análisis tarda unos 20 s\.$/);
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'online');
  });
  it('despertando', () => {
    render(<Harness health={{ state: 'waking' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('El servidor está arrancando: la primera consulta puede tardar 40–60 s.');
  });
  it('comprobando', () => {
    render(<Harness health={{ state: 'checking' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('La primera consulta puede tardar 40–60 s si estaba inactivo.');
  });
  it('offline ofrece el ejemplo', () => {
    render(<Harness health={{ state: 'offline' }} />);
    expect(within(screen.getByRole('status')).getByRole('button', { name: 'ver un informe de ejemplo' })).toBeInTheDocument();
  });
});

it('muestra el aviso de privacidad de primera capa', () => {
  render(<Harness />);
  expect(screen.getByText(/No escribas datos personales/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Información de privacidad' })).toHaveAttribute('href', '#privacidad');
});

// C-26 of the legal review: the answers hidden under «Más detalles» and the
// «ninguno» sent when no data type is ticked reach the model as facts.
describe('respuestas por defecto', () => {
  it('se avisan junto al botón, que las lleva como descripción', () => {
    render(<Harness />);
    const note = screen.getByText(/Si no las cambias en «Más detalles»/);
    expect(note).toHaveTextContent('Respuestas por defecto.');
    expect(note).toHaveTextContent('envía «ninguno»');
    // The form sends monetizacion: null, and the server writes it into the prompt
    // as «Monetización: ninguna» (legaldev app/rag.py:571, _build_user_message).
    expect(note).toHaveTextContent('Si dejas la monetización en «Sin especificar», cuenta como «ninguna»');
    expect(screen.getByRole('button', { name: 'Analizar proyecto' })).toHaveAccessibleDescription(
      /^Respuestas por defecto\./,
    );
  });

  it('el aviso describe lo que de verdad se envía sin abrir «Más detalles»', () => {
    // If this fails, the defaults changed: update the note in Demo.tsx too.
    expect(DEFAULT_VALUES).toMatchObject({
      tiene_usuarios_registrados: true,
      usuarios_ue: true,
      usuarios_menores: false,
      transferencia_datos_terceros: false,
      acceso_publico: false,
      contenido_digital: false,
      monetizacion: null,
    });
    expect(buildPayload(DEFAULT_VALUES).tipos_datos_personales).toEqual(['ninguno']);
    expect(buildPayload(DEFAULT_VALUES).monetizacion).toBeNull();
  });

  it('la opción de monetización que nombra el aviso es la que viene elegida', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Más detalles' }));
    const select = screen.getByLabelText('Monetización') as HTMLSelectElement;
    expect(select.selectedOptions[0]).toHaveTextContent('Sin especificar');
  });
});

it('la primera capa dice que a Groq va todo el cuestionario, no solo la descripción', () => {
  render(<Harness />);
  expect(screen.getByText(/^Tus respuestas, incluida la descripción, se envían al proveedor del modelo/)).toBeInTheDocument();
});
