export interface BatchLimits {
  maxTexts: number
  maxCharacters: number
}

export function splitIntoBatches(texts: string[], limits: BatchLimits): string[][] {
  const batches: string[][] = []
  let current: string[] = []
  let currentLength = 0

  for (const text of texts) {
    const overflows = current.length >= limits.maxTexts || currentLength + text.length > limits.maxCharacters
    if (current.length > 0 && overflows) {
      batches.push(current)
      current = []
      currentLength = 0
    }
    current.push(text)
    currentLength += text.length
  }

  if (current.length > 0) batches.push(current)
  return batches
}
