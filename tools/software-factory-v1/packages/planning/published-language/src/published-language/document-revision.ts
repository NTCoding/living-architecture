import { InvalidPlanningIdentifierError } from './planning-values'

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
] as const

const SHA256_INIT = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
] as const

const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
}

function padSha256Bytes(bytes: Uint8Array): DataView {
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000)
  const bitLenLo = (bytes.length * 8) >>> 0
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLength)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 8, bitLenHi, false)
  view.setUint32(paddedLength - 4, bitLenLo, false)
  return view
}

function buildMessageSchedule(view: DataView, offset: number): DataView {
  const schedule = new DataView(new ArrayBuffer(64 * 4))
  for (const idx of Array.from({ length: 16 }, (_, i) => i)) {
    schedule.setUint32(idx * 4, view.getUint32(offset + idx * 4, false), false)
  }
  for (const idx of Array.from({ length: 48 }, (_, i) => i + 16)) {
    const w15 = schedule.getUint32((idx - 15) * 4, false)
    const w2 = schedule.getUint32((idx - 2) * 4, false)
    const w16 = schedule.getUint32((idx - 16) * 4, false)
    const w7 = schedule.getUint32((idx - 7) * 4, false)
    const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3)
    const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10)
    schedule.setUint32(idx * 4, (w16 + s0 + w7 + s1) >>> 0, false)
  }
  return schedule
}

function compressBlock(hash: DataView, schedule: DataView): void {
  const work = new DataView(new ArrayBuffer(32))
  for (const idx of Array.from({ length: 8 }, (_, i) => i)) {
    work.setUint32(idx * 4, hash.getUint32(idx * 4, false), false)
  }
  for (const [idx, kWord] of SHA256_K.entries()) {
    const w0 = work.getUint32(0, false)
    const w1 = work.getUint32(4, false)
    const w2 = work.getUint32(8, false)
    const w3 = work.getUint32(12, false)
    const w4 = work.getUint32(16, false)
    const w5 = work.getUint32(20, false)
    const w6 = work.getUint32(24, false)
    const w7 = work.getUint32(28, false)
    const s1 = rotr(w4, 6) ^ rotr(w4, 11) ^ rotr(w4, 25)
    const ch = (w4 & w5) ^ (~w4 & w6)
    const temp1 = (w7 + s1 + ch + kWord + schedule.getUint32(idx * 4, false)) >>> 0
    const s0 = rotr(w0, 2) ^ rotr(w0, 13) ^ rotr(w0, 22)
    const maj = (w0 & w1) ^ (w0 & w2) ^ (w1 & w2)
    const temp2 = (s0 + maj) >>> 0
    work.setUint32(28, w6, false)
    work.setUint32(24, w5, false)
    work.setUint32(20, w4, false)
    work.setUint32(16, (w3 + temp1) >>> 0, false)
    work.setUint32(12, w2, false)
    work.setUint32(8, w1, false)
    work.setUint32(4, w0, false)
    work.setUint32(0, (temp1 + temp2) >>> 0, false)
  }
  for (const idx of Array.from({ length: 8 }, (_, i) => i)) {
    hash.setUint32(
      idx * 4,
      (hash.getUint32(idx * 4, false) + work.getUint32(idx * 4, false)) >>> 0,
      false,
    )
  }
}

function computeSha256Hex(content: string): string {
  const bytes = new TextEncoder().encode(content)
  const view = padSha256Bytes(bytes)
  const hash = new DataView(new ArrayBuffer(32))
  for (const [idx, initWord] of SHA256_INIT.entries()) {
    hash.setUint32(idx * 4, initWord, false)
  }
  const blockCount = view.byteLength / 64
  for (const blockIndex of Array.from({ length: blockCount }, (_, i) => i)) {
    const schedule = buildMessageSchedule(view, blockIndex * 64)
    compressBlock(hash, schedule)
  }
  return Array.from({ length: 8 }, (_, idx) =>
    hash
      .getUint32(idx * 4, false)
      .toString(16)
      .padStart(8, '0'),
  ).join('')
}

/** @riviere-role value-object */
export class DocumentRevision {
  declare private readonly brand: 'DocumentRevision'

  private constructor(readonly value: string) {}

  static fromContent(markdown: string): DocumentRevision {
    return new DocumentRevision(computeSha256Hex(markdown))
  }

  static parse(raw: string): DocumentRevision {
    const normalized = raw.trim().toLowerCase()
    if (!SHA256_HEX_PATTERN.test(normalized)) {
      throw new InvalidPlanningIdentifierError(
        `Invalid document revision '${raw}'. Expected a 64-character lowercase SHA-256 hex digest.`,
      )
    }
    return new DocumentRevision(normalized)
  }

  equals(other: DocumentRevision): boolean {
    return this.value === other.value
  }

  toString(): string {
    return this.value
  }
}
