import { useState, type ReactElement } from 'react'
import type { SubmittedAnswerItem } from './problem-definition-workspace-frame'

function IsometricSynthesisSvg({
  answers,
}: Readonly<{ readonly answers: readonly SubmittedAnswerItem[] }>): ReactElement {
  return (
    <svg
      viewBox="0 0 600 176"
      className="h-[176px] w-full"
      aria-hidden="true"
      fill="none"
    >
      <g stroke="var(--cad-navy-border)" strokeWidth="1.2">
        <polyline points="86,32 162,32 204,68 250,68" />
        <polyline points="86,70 174,70 202,84 250,84" />
        <polyline points="86,108 174,108 202,96 250,96" />
        <polyline points="86,146 162,146 204,112 250,112" />
        <polyline points="350,88 418,88 438,62 462,62" />
        <polyline points="350,88 462,88" />
        <polyline points="350,88 418,88 438,114 462,114" />
      </g>

      <polyline points="86,32 162,32 204,68 250,68" className="cad-wait-iso-wire" />
      <polyline
        points="86,70 174,70 202,84 250,84"
        className="cad-wait-iso-wire cad-wait-iso-wire-delay-1"
      />
      <polyline
        points="86,108 174,108 202,96 250,96"
        className="cad-wait-iso-wire cad-wait-iso-wire-delay-2"
      />
      <polyline
        points="86,146 162,146 204,112 250,112"
        className="cad-wait-iso-wire cad-wait-iso-wire-delay-3"
      />

      {answers.map((item, index) => {
        const y = 32 + index * 38
        return (
          <g key={item.code}>
            <rect
              x="16"
              y={y - 11}
              width="70"
              height="22"
              rx="4"
              fill="var(--cad-navy-elevated)"
              stroke="var(--cad-navy-border)"
              strokeWidth="1.2"
            />
            <circle cx="86" cy={y} r="3" fill="var(--cad-navy-blue-ink)" />
            <text
              x="51"
              y={y + 4}
              textAnchor="middle"
              fill="var(--cad-navy-ink)"
              fontFamily="var(--cad-font-mono)"
              fontSize="10.5"
              fontWeight="600"
            >
              {item.code}
            </text>
          </g>
        )
      })}

      <circle cx="300" cy="88" r="54" className="cad-wait-iso-orbit" />

      <g className="cad-wait-iso-prism">
        <polygon points="300,44 340,66 300,88 260,66" className="cad-wait-iso-face-c" />
        <polygon points="260,66 300,88 300,132 260,110" className="cad-wait-iso-face-a" />
        <polygon points="340,66 300,88 300,132 340,110" className="cad-wait-iso-face-b" />
        <line x1="300" y1="44" x2="300" y2="132" stroke="var(--cad-navy-ink)" strokeOpacity="0.45" />
      </g>

      <rect
        x="462"
        y="40"
        width="120"
        height="96"
        rx="5"
        fill="var(--cad-navy-elevated)"
        stroke="var(--cad-navy-border)"
        strokeWidth="1.2"
      />
      <text
        x="476"
        y="57"
        fill="var(--cad-navy-muted-hi)"
        fontFamily="var(--cad-font-mono)"
        fontSize="10.5"
        fontWeight="600"
      >
        DRAFT.MD
      </text>
      <line x1="476" y1="74" x2="564" y2="74" className="cad-wait-iso-plot-line" />
      <line
        x1="476"
        y1="92"
        x2="550"
        y2="92"
        className="cad-wait-iso-plot-line cad-wait-iso-wire-delay-1"
      />
      <line
        x1="476"
        y1="110"
        x2="560"
        y2="110"
        className="cad-wait-iso-plot-line cad-wait-iso-wire-delay-2"
      />
    </svg>
  )
}

/** @riviere-role ui-component */
export function IsometricBlueprintWorking({
  answers,
}: Readonly<{ readonly answers: readonly SubmittedAnswerItem[] }>): ReactElement {
  const [answersExpanded, setAnswersExpanded] = useState(false)

  return (
    <div
      data-working-surface="isometric-blueprint"
      aria-live="polite"
      className="cad-wait-sheet p-5"
    >
      <div className="cad-prose-measure mx-auto space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="m-0 font-head text-[17px] font-bold text-[var(--cad-ink)]">
            Problem definition
          </h3>
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-blue-ink)] uppercase">
            Synthesis active
          </span>
        </div>

        <div className="cad-wait-chamber p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
              CAD Synthesis Chamber · 4 Inputs
            </span>
            <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-navy-teal-ink)] uppercase">
              Compiling draft
            </span>
          </div>

          <IsometricSynthesisSvg answers={answers} />

          <p className="m-0 mt-2 text-[12.5px] leading-relaxed text-[var(--cad-navy-ink)]">
            The agent is cross-checking your 4 answers to decide whether to ask follow-up questions
            or draft the Problem Definition document.
          </p>
        </div>

        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70">
          <button
            type="button"
            aria-expanded={answersExpanded}
            onClick={() => {
              setAnswersExpanded((open) => !open)
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-3 py-2 text-left font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase"
          >
            <span>Round 1 · 4 answers sent</span>
            <span>{answersExpanded ? '▾' : '▸'}</span>
          </button>
          {answersExpanded ? (
            <div className="space-y-2 border-t border-[var(--cad-line-soft)] px-3 py-2.5">
              {answers.map((item) => (
                <div key={item.code}>
                  <div className="text-[12px] font-semibold text-[var(--cad-ink)]">
                    {item.question}
                  </div>
                  <p className="m-0 text-[12px] text-[var(--cad-ink)]">{item.answer}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
