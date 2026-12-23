import { fireEvent, screen, within } from '@testing-library/react'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { SidebarProvider } from '@/components/ui/sidebar'
import { i18next, loadLocaleResources } from '@/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'
import { BrandOverview } from './BrandOverview'
import { FactsLedger } from './FactsSection'
import { GuardrailsEditor } from './GuardrailsEditor'
import {
  FACT_KINDS,
  FACT_SUBJECTS,
  daysBetween,
  factKindCopy,
  factSubjectCopy,
  todayISO,
  type BrandFact,
} from './facts'
import type { BrandData, GuardrailsStance } from './types'

/**
 * The facts ledger, the hub's facts and stance rows and the stance card in a
 * language that is not English — the only test that can tell a catalogue entry
 * from a literal left behind.
 */

// jsdom lays nothing out, so the table's virtualiser would draw no rows: draw
// them all, as a tall enough viewport would.
vi.mock('@tanstack/react-virtual', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-virtual')>()),
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        start: index * 48,
        size: 48,
        end: (index + 1) * 48,
        lane: 0,
      })),
    getTotalSize: () => count * 48,
    measureElement: () => {},
  }),
}))

const DECIDED: GuardrailsStance = {
  none: true,
  decidedAt: '2026-01-12T12:00:00Z',
  decidedBy: null,
  decidedByName: null,
}

vi.mock('@/hooks/useGuardrailsStance', () => ({
  useGuardrailsStance: () => DECIDED,
  useSetGuardrailsStance: () => ({ mutate: vi.fn() }),
}))

/** A day `days` from today, as the ledger writes one. */
function dayFromNow(days: number): string {
  const now = new Date()
  return todayISO(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days),
  )
}

const fact = (over: Partial<BrandFact>): BrandFact => ({
  id: 'f1',
  statement: 'La piscina está a 29 °C',
  subject: 'us',
  kind: 'measured',
  source: '',
  addedAt: '2026-01-02',
  checkedAt: '',
  expiresAt: '',
  ...over,
})

const BRAND: BrandData = {
  voices: [],
  audiences: [],
  guardrails: null,
  look: null,
  templates: [],
  positioning: null,
  facts: [],
  guardrailsStance: DECIDED,
}

const ledger = (facts: BrandFact[]) =>
  renderWithProviders(
    <SidebarProvider>
      <FactsLedger
        facts={facts}
        onSave={async () => {}}
        onRemove={async () => {}}
      />
    </SidebarProvider>,
  )

const hub = (facts: BrandFact[]) =>
  renderWithProviders(
    <BrandOverview
      brand={{ status: 'ready', data: BRAND }}
      facts={facts}
      stance={DECIDED}
    />,
  )

beforeAll(async () => {
  await loadLocaleResources('es')
  await loadLocaleResources('uk')
  await i18next.changeLanguage('es')
})

afterEach(async () => {
  await i18next.changeLanguage('es')
})

afterAll(async () => {
  await i18next.changeLanguage('en')
})

describe('the facts ledger in Spanish', () => {
  it('draws its button, tabs, search and rows from the catalogue', async () => {
    await ledger([fact({})])

    expect(
      screen.getByRole('button', { name: 'Añadir un dato' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Todos/ })).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: /^Oportunidades/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByLabelText('Buscar en el registro de datos'),
    ).toHaveAttribute('placeholder', 'Buscar afirmaciones')
    expect(screen.getByText('Sobre nosotros')).toBeInTheDocument()
    expect(screen.getByText('Medido')).toBeInTheDocument()
    // Its dates too: a calendar day, with Spanish's month.
    expect(screen.getByText('02 ene 26')).toBeInTheDocument()

    for (const english of [
      /add a fact/i,
      'About this business',
      'About us',
      'Problems',
      'Measured',
      'Jan',
    ]) {
      expect(document.body.textContent).not.toMatch(english)
    }
  })

  it('words the modal, its hints and its buttons in Spanish', async () => {
    await ledger([fact({})])
    fireEvent.click(
      screen.getByRole('button', { name: 'La piscina está a 29 °C' }),
    )
    const modal = within(screen.getByRole('dialog'))

    expect(modal.getByText('Editar esta afirmación')).toBeInTheDocument()
    expect(modal.getByText('Última comprobación')).toBeInTheDocument()
    expect(
      modal.getByText(factSubjectCopy(i18next.t, 'us').hint),
    ).toBeInTheDocument()
    expect(modal.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(
      /Edit this statement|Last checked|Expires|Source|SAVE|Written as it/,
    )
  })

  it('says what an empty ledger costs in Spanish', async () => {
    await ledger([])
    expect(
      screen.getByText(/No se afirma nada como cierto/),
    ).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/Nothing is stated/)
  })

  it('translates every subject and kind, and none of their ids', () => {
    const en = i18next.getFixedT('en')
    for (const { id } of FACT_SUBJECTS) {
      expect(factSubjectCopy(i18next.t, id).hint).not.toBe(
        factSubjectCopy(en, id).hint,
      )
    }
    for (const { id } of FACT_KINDS) {
      expect(factKindCopy(i18next.t, id).label).not.toBe(
        factKindCopy(en, id).label,
      )
    }
    // The ids are what the API is sent.
    expect(FACT_SUBJECTS.map((s) => s.id)).toEqual([
      'us',
      'problem',
      'opportunity',
    ])
    expect(FACT_KINDS.map((k) => k.id)).toEqual([
      'measured',
      'documented',
      'commitment',
      'judgement',
    ])
  })
})

describe('the hub’s facts and stance rows', () => {
  const stale = [
    fact({ id: 'a', expiresAt: dayFromNow(-3) }),
    fact({ id: 'b', expiresAt: dayFromNow(5) }),
    fact({ id: 'c', expiresAt: dayFromNow(6) }),
  ]

  it('are Spanish, the decision’s date included', async () => {
    expect(daysBetween(todayISO(), stale[1].expiresAt)).toBe(5)
    await hub(stale)

    expect(screen.getByText('Sobre este negocio')).toBeInTheDocument()
    expect(screen.getByText('Fuera de fecha')).toBeInTheDocument()
    expect(
      screen.getByText('1 caducado y 2 caducan en menos de un mes'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Nada que restringir, a propósito'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Decidido el 12 de enero de 2026'),
    ).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(
      /Past its date|expired|within a month|Nothing to restrict|Decided|About this business/,
    )
  })

  it('count in Ukrainian’s own plural forms', async () => {
    await i18next.changeLanguage('uk')
    await hub(stale)
    expect(
      screen.getByText(/1 прострочений.*2 спливають протягом місяця/),
    ).toBeInTheDocument()
  })
})

describe('the guardrails stance card in Spanish', () => {
  it('words the question, the answer and when it was given', async () => {
    await renderWithProviders(
      <SidebarProvider>
        <GuardrailsEditor
          back={null}
          guardrails={null}
          onSave={async () => {}}
        />
      </SidebarProvider>,
    )
    expect(screen.getByText('¿Nada que restringir?')).toBeInTheDocument()
    expect(
      screen.getByRole('switch', {
        name: 'Este espacio de trabajo ha decidido que no necesita límites.',
      }),
    ).toBeChecked()
    expect(screen.getByText(/^Registrado el 12 de enero\./)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(
      /Nothing to restrict|Some workspaces|Recorded/,
    )
  })
})
