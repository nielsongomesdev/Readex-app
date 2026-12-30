export function settleWithin<T>(task: Promise<T>, limitMs: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), limitMs)
    task.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}
