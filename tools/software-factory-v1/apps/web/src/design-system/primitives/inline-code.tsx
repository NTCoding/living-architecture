import { Fragment, type ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface InlineCodeProps {
  readonly text: string
}

const CODE_PATTERN = /`[^`]+`/

/**
 * A line of text from GitHub, such as the title of a ticket. The code between its backticks is
 * drawn as code, so that no backtick is left on the page.
 * @riviere-role ui-design-system-primitive
 */
export function InlineCode({ text }: Readonly<InlineCodeProps>): ReactElement {
  const match = CODE_PATTERN.exec(text)
  if (match === null) {
    return <Fragment>{text}</Fragment>
  }
  const [code] = match
  return (
    <Fragment>
      {text.slice(0, match.index)}
      <code className="cad-inline-code">{code.slice(1, -1)}</code>
      <InlineCode text={text.slice(match.index + code.length)} />
    </Fragment>
  )
}
