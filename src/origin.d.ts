import type { ToolRunContext } from '@deepseek-ai/dsh-tools'

export interface SavedPtcOrigin {
  readonly name: string
  readonly project: string
  readonly revision: string
}

/** The saved PTC script behind a host tool call, when one is still executing. */
export function getSavedPtcOrigin(exec: Pick<ToolRunContext, 'parent'>): SavedPtcOrigin | undefined
