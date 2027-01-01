import { ChevronDown, Star } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { groupsOfModels, nameOfModel, shortNameOf, type LoadedModels } from './usable-models'
import type { FavouriteModels } from '../../runtime/use-favourite-models'

/** @riviere-role ui-component */
export interface ModelFieldProps {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly loaded: LoadedModels
  readonly favourites: FavouriteModels
  readonly onChange: (model: string) => void
}

function ModelRow({
  model,
  name,
  chosen,
  starred,
  onChoose,
  onStar,
}: Readonly<{
  readonly model: string
  readonly name: string
  readonly chosen: boolean
  readonly starred: boolean
  readonly onChoose: (model: string) => void
  readonly onStar: (model: string) => void
}>): ReactElement {
  return (
    <li
      className={`flex items-center ${chosen ? 'bg-[var(--cad-blue)]/10' : 'hover:bg-[var(--cad-blue)]/5'}`}
    >
      <button
        type="button"
        aria-pressed={starred}
        aria-label={`Favourite ${name}`}
        onClick={() => {
          onStar(model)
        }}
        className="cursor-pointer border-0 bg-transparent py-1.5 pr-1 pl-3"
      >
        <Star
          size={14}
          aria-hidden="true"
          className={
            starred ? 'fill-[var(--cad-amber)] text-[var(--cad-amber)]' : 'text-[var(--cad-ink-3)]'
          }
        />
      </button>
      <button
        type="button"
        aria-current={chosen}
        onClick={() => {
          onChoose(model)
        }}
        className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent px-2 py-1.5 text-left text-[13px] break-words text-[var(--cad-ink)]"
      >
        {name}
      </button>
    </li>
  )
}

function ModelList({
  value,
  loaded,
  favourites,
  onChoose,
}: Readonly<
  Pick<ModelFieldProps, 'value' | 'loaded' | 'favourites'> & {
    readonly onChoose: (model: string) => void
  }
>): ReactElement {
  const { models, failure } = loaded
  if (models === undefined) {
    return <p className="px-3 py-2 text-[13px] text-[var(--cad-ink)]">{failure ?? 'Loading…'}</p>
  }
  return (
    <>
      {groupsOfModels(models, favourites.favourites, value).map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="px-3 pt-2 pb-1 font-mono text-[10.5px] font-semibold text-[var(--cad-ink-2)] uppercase">
            {group.title}
          </h3>
          <ul className="list-none p-0">
            {group.models.map((model) => (
              <ModelRow
                key={model}
                model={model}
                name={
                  group.provider === undefined ? nameOfModel(model, models) : shortNameOf(model)
                }
                chosen={model === value}
                starred={favourites.favourites.includes(model)}
                onChoose={onChoose}
                onStar={favourites.toggle}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

/**
 * Lets the person choose one of the models that the factory has a key for.
 * @riviere-role ui-component
 */
export function ModelField({
  id,
  label,
  value,
  loaded,
  favourites,
  onChange,
}: Readonly<ModelFieldProps>): ReactElement {
  const [open, setOpen] = useState(false)
  const fieldRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) {
      return undefined
    }
    function closeFromOutside(event: PointerEvent): void {
      const pressed = event.target
      if (pressed instanceof Node && fieldRef.current?.contains(pressed) === false) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeFromOutside)
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside)
    }
  }, [open])

  function close(): void {
    setOpen(false)
    buttonRef.current?.focus()
  }

  /** Escape closes only the list, so the dialog around it stays open. */
  function handleKeyDown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') {
      close()
    }
  }

  return (
    <div
      ref={fieldRef}
      data-owns-escape={open ? '' : undefined}
      className="relative"
      onKeyDown={handleKeyDown}
    >
      <span
        id={`${id}-label`}
        className="mb-1 block text-[13px] font-semibold text-[var(--cad-ink)]"
      >
        {label}
      </span>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-labelledby={`${id}-label ${id}`}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => {
          setOpen(!open)
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-left text-[13px] text-[var(--cad-ink)]"
      >
        {value === '' ? 'Choose a model' : nameOfModel(value, loaded.models ?? [])}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-[var(--cad-ink-2)] ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div
          id={`${id}-list`}
          className="absolute top-full right-0 left-0 z-20 mt-1 max-h-[292px] overflow-y-auto rounded-cad border border-[var(--cad-line)] bg-white pb-1.5 shadow-lg"
        >
          <ModelList
            value={value}
            loaded={loaded}
            favourites={favourites}
            onChoose={(model) => {
              onChange(model)
              close()
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
