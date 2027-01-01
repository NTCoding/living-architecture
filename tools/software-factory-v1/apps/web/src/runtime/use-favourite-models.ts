import { useState } from 'react'

const STORAGE_KEY = 'software-factory:favourite-models'

/** @riviere-role ui-client */
export interface FavouriteModels {
  readonly favourites: readonly string[]
  readonly toggle: (model: string) => void
}

function readFavourites(): readonly string[] {
  const stored = globalThis.localStorage.getItem(STORAGE_KEY)
  if (stored === null) {
    return []
  }
  return stored.split('\n').filter((model) => model !== '')
}

/**
 * The models that the person starred in this browser.
 * @riviere-role ui-client
 */
export function useFavouriteModels(): FavouriteModels {
  const [favourites, setFavourites] = useState(readFavourites)

  function toggle(model: string): void {
    const next = favourites.includes(model)
      ? favourites.filter((other) => other !== model)
      : [...favourites, model]
    globalThis.localStorage.setItem(STORAGE_KEY, next.join('\n'))
    setFavourites(next)
  }

  return { favourites, toggle }
}
