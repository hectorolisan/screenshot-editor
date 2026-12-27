import { getState, pageOf, setState } from './store'
import type { Page } from './style'

export const hrefOf = (page: Page) => import.meta.env.BASE_URL + (page === 'code' ? 'code/' : '')

const TITLES: Record<Page, string> = {
  image: 'Screenshot Editor',
  code: 'Código · Screenshot Editor',
}

function sync() {
  const page = pageOf(location.pathname)
  document.title = TITLES[page]
  if (page !== getState().page) setState({ page, capture: null })
}

addEventListener('popstate', sync)

// client-side switch: a full load would drop the image and the code
export function goTo(page: Page) {
  if (page === getState().page) return
  history.pushState(null, '', hrefOf(page))
  sync()
}
