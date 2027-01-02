import { InvalidPlanningIdentifierError } from './epic'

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

const WORD_BYTES = 4
const BLOCK_BYTES = 64
const HASH_OFFSETS = offsetsBetween(0, 8)
const READ_OFFSETS = offsetsBetween(0, 16)
const MIXED_OFFSETS = offsetsBetween(16, 64)

const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/

function offsetsBetween(firstWord: number, endWord: number): readonly number[] {
  return Array.from({ length: endWord - firstWord }, (_, word) => (firstWord + word) * WORD_BYTES)
}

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

function fillMessageSchedule(schedule: DataView, view: DataView, blockOffset: number): void {
  for (const offset of READ_OFFSETS) {
    schedule.setUint32(offset, view.getUint32(blockOffset + offset))
  }
  for (const offset of MIXED_OFFSETS) {
    const w15 = schedule.getUint32(offset - 15 * WORD_BYTES)
    const w2 = schedule.getUint32(offset - 2 * WORD_BYTES)
    const w16 = schedule.getUint32(offset - 16 * WORD_BYTES)
    const w7 = schedule.getUint32(offset - 7 * WORD_BYTES)
    const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3)
    const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10)
    schedule.setUint32(offset, w16 + s0 + w7 + s1)
  }
}

function compressBlock(hash: DataView, work: DataView, schedule: DataView): void {
  for (const offset of HASH_OFFSETS) {
    work.setUint32(offset, hash.getUint32(offset))
  }
  SHA256_K.forEach((kWord, round) => {
    const w0 = work.getUint32(0)
    const w1 = work.getUint32(4)
    const w2 = work.getUint32(8)
    const w3 = work.getUint32(12)
    const w4 = work.getUint32(16)
    const w5 = work.getUint32(20)
    const w6 = work.getUint32(24)
    const w7 = work.getUint32(28)
    const s1 = rotr(w4, 6) ^ rotr(w4, 11) ^ rotr(w4, 25)
    const ch = (w4 & w5) ^ (~w4 & w6)
    const temp1 = w7 + s1 + ch + kWord + schedule.getUint32(round * WORD_BYTES)
    const s0 = rotr(w0, 2) ^ rotr(w0, 13) ^ rotr(w0, 22)
    const maj = (w0 & w1) ^ (w0 & w2) ^ (w1 & w2)
    work.setUint32(28, w6)
    work.setUint32(24, w5)
    work.setUint32(20, w4)
    work.setUint32(16, w3 + temp1)
    work.setUint32(12, w2)
    work.setUint32(8, w1)
    work.setUint32(4, w0)
    work.setUint32(0, temp1 + s0 + maj)
  })
  for (const offset of HASH_OFFSETS) {
    hash.setUint32(offset, hash.getUint32(offset) + work.getUint32(offset))
  }
}

/** Every page reads the revision of every document, so the blocks share their buffers. */
function computeSha256Hex(content: string): string {
  const view = padSha256Bytes(new TextEncoder().encode(content))
  const hash = new DataView(new ArrayBuffer(32))
  const work = new DataView(new ArrayBuffer(32))
  const schedule = new DataView(new ArrayBuffer(BLOCK_BYTES * WORD_BYTES))
  SHA256_INIT.forEach((initWord, word) => hash.setUint32(word * WORD_BYTES, initWord))
  Array.from({ length: view.byteLength / BLOCK_BYTES }, (_, block) => block * BLOCK_BYTES).forEach(
    (blockOffset) => {
      fillMessageSchedule(schedule, view, blockOffset)
      compressBlock(hash, work, schedule)
    },
  )
  return HASH_OFFSETS.map((offset) => hash.getUint32(offset).toString(16).padStart(8, '0')).join('')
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
