import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FormField, SelectInput, TextArea, TextInput } from './index'

describe('FormField', () => {
  it('labels the field inside it', () => {
    render(
      <FormField id="title" label="Title">
        <TextInput id="title" />
      </FormField>,
    )

    expect(screen.getByRole('textbox', { name: 'Title' })).toBeVisible()
  })

  it('has a hint that the field can refer to', () => {
    render(
      <FormField id="summary" label="Summary" hint="One or two sentences.">
        <TextArea id="summary" aria-describedby="summary-hint" />
      </FormField>,
    )

    expect(screen.getByRole('textbox', { name: 'Summary' })).toHaveAccessibleDescription(
      'One or two sentences.',
    )
  })
})

describe('SelectInput', () => {
  it('offers its options', () => {
    render(
      <SelectInput aria-label="Epic">
        <option>All epics</option>
      </SelectInput>,
    )

    expect(screen.getByRole('combobox', { name: 'Epic' })).toHaveTextContent('All epics')
  })
})
