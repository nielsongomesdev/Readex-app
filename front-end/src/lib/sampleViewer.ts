export const SAMPLE_VIEWER_PATH = '/sample-viewer.html'
export const SAMPLE_VIEWER_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox'

const MESSAGE_SOURCE = 'readex-sample-viewer'
const STATUSES = ['ready', 'not-found', 'unavailable'] as const

export type SampleViewerStatus = (typeof STATUSES)[number]

export interface SampleSource {
  googleVolumeId: string | null
  identifiers: string[]
}

export function sampleViewerIdentifiers(sample: SampleSource): string[] {
  const volume = sample.googleVolumeId ? [sample.googleVolumeId] : []
  return [...new Set([...volume, ...sample.identifiers])]
}

export function sampleViewerUrl(identifiers: string[]): string {
  return `${SAMPLE_VIEWER_PATH}#${identifiers.map(encodeURIComponent).join(',')}`
}

export function readViewerStatus(data: unknown): SampleViewerStatus | null {
  if (typeof data !== 'object' || data === null) return null
  const { source, status } = data as { source?: unknown; status?: unknown }
  if (source !== MESSAGE_SOURCE) return null
  return STATUSES.find((known) => known === status) ?? null
}
