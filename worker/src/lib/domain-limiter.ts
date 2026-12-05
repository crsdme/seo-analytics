type Bucket = {
  timestamps: number[]
}

const buckets = new Map<string, Bucket>()

export async function waitForDomainSlot(
  domain: string,
  max: number,
  durationMs: number,
): Promise<void> {
  for (;;) {
    const now = Date.now()
    const bucket = buckets.get(domain) ?? { timestamps: [] }
    bucket.timestamps = bucket.timestamps.filter(t => now - t < durationMs)

    if (bucket.timestamps.length < max) {
      // jitter 200–800ms
      const jitter = 200 + Math.floor(Math.random() * 600)
      await sleep(jitter)
      bucket.timestamps.push(Date.now())
      buckets.set(domain, bucket)
      return
    }

    const oldest = bucket.timestamps[0]!
    const wait = durationMs - (now - oldest) + 50
    await sleep(Math.max(wait, 50))
  }
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
