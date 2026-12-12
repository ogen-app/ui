import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import type { CampaignType } from '@/types/campaigns'
import { EndDateField } from './EndDateField'
import type { StrategyFormValues } from './schema'

const typeWith = (n: number): CampaignType => ({
  id: 't',
  name: n === 1 ? 'evergreen' : 'product_launch',
  is_system: true,
  phases: Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    campaign_type_id: 't',
    name: `Phase ${i + 1}`,
    purpose: '',
    sequence: i + 1,
  })),
})

let form: UseFormReturn<StrategyFormValues>

function Harness({
  end,
  start = '2026-04-18T00:00:00Z',
  children,
}: {
  end: string | null
  start?: string | null
  children: ReactNode
}) {
  const f = useForm<StrategyFormValues>({
    defaultValues: {
      start_date: start,
      end_date: end,
      goal_cadence: 'week',
      timezone: '',
    } as StrategyFormValues,
  })
  useEffect(() => {
    form = f
  })
  return <FormProvider {...f}>{children}</FormProvider>
}

function renderField(end: string | null, type: CampaignType) {
  return render(
    <Harness end={end}>
      <EndDateField type={type} />
    </Harness>,
  )
}

describe('EndDateField', () => {
  it('ticks the box exactly when there is no end date', () => {
    renderField(null, typeWith(1))
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(screen.getByText('No end date')).toBeInTheDocument()
  })

  it('never says "no end date" over a date the form will save', () => {
    // The date is the only state: a type switch or a reset that leaves a date
    // in the form can't leave the box ticked over it.
    renderField('2026-12-31', typeWith(1))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('clears the date when ticked, and puts in a plan’s end when unticked', async () => {
    renderField('2026-12-31', typeWith(1))
    await userEvent.click(screen.getByRole('checkbox'))
    expect(form.getValues('end_date')).toBeNull()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(form.getValues('end_date')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('unticks to a date even before the campaign has a start date', async () => {
    render(
      <Harness end={null} start={null}>
        <EndDateField type={typeWith(1)} />
      </Harness>,
    )
    await userEvent.click(screen.getByRole('checkbox'))
    expect(form.getValues('end_date')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('is off, with the reason, for a type whose phases need an end date', () => {
    renderField(null, typeWith(3))
    expect(screen.getByRole('checkbox')).toBeDisabled()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(
      screen.getByText(
        'This type has 3 phases, which need an end date to be laid out.',
      ),
    ).toBeInTheDocument()
  })
})
