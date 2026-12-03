import type { FemboyApi } from '../shared/api'

declare global {
  interface Window {
    femboy?: FemboyApi
  }
}

export {}
