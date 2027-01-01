import { useEffect, useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-state-hook */
export interface ModelGroup {
  readonly title: string
  /** Undefined for the favourites, which can have several providers. */
  readonly provider?: string | undefined
  readonly models: readonly string[]
}

function providerOf(model: string): string {
  return model.slice(0, model.indexOf('/'))
}

/** @riviere-role ui-state-hook */
export function shortNameOf(model: string): string {
  return model.slice(model.indexOf('/') + 1)
}

/**
 * The model without its provider, or with it when another provider has a model of the same name.
 * @riviere-role ui-state-hook
 */
export function nameOfModel(model: string, usable: readonly string[]): string {
  const shortName = shortNameOf(model)
  const sameName = usable.filter((other) => shortNameOf(other) === shortName)
  return sameName.length > 1 ? model : shortName
}

/**
 * The favourites first, then the other models of each provider. The provider of the chosen model is
 * on top, because the person most likely stays with it.
 * @riviere-role ui-state-hook
 */
export function groupsOfModels(
  usable: readonly string[],
  favourites: readonly string[],
  chosen: string,
): readonly ModelGroup[] {
  const starred = favourites.filter((model) => usable.includes(model))
  const others = usable.filter((model) => !starred.includes(model))
  const chosenProvider = providerOf(chosen)
  const providers = [...new Set(others.map(providerOf))].toSorted(
    (first, second) =>
      Number(second === chosenProvider) - Number(first === chosenProvider) ||
      first.localeCompare(second),
  )
  return [
    ...(starred.length === 0 ? [] : [{ title: 'Favourites', models: starred }]),
    ...providers.map((provider) => ({
      title: provider.replaceAll('-', ' '),
      provider,
      models: others.filter((model) => providerOf(model) === provider),
    })),
  ]
}

/** @riviere-role ui-state-hook */
export interface LoadedModels {
  /** Undefined until the factory answers. */
  readonly models: readonly string[] | undefined
  readonly failure: string | undefined
}

/** @riviere-role ui-state-hook */
export function useUsableModels(): LoadedModels {
  const { client } = useFactoryRuntime()
  const [loaded, setLoaded] = useState<LoadedModels>({ models: undefined, failure: undefined })

  useEffect(() => {
    const tracker = { cancelled: false }
    client
      .listModels()
      .then((models) => {
        if (!tracker.cancelled) {
          setLoaded({ models, failure: undefined })
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          const failure = error instanceof Error ? error.message : 'The factory gave no reason.'
          setLoaded({ models: undefined, failure })
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client])

  return loaded
}
