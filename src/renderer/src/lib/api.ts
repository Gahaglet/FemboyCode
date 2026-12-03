import type { FemboyApi } from '@shared/api'
import { createMockApi } from './mock'

export const isMock = !window.femboy
export const api: FemboyApi = window.femboy ?? createMockApi()
