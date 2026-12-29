// SPDX-License-Identifier: Apache-2.0
import './cvnss.js'
const codec = globalThis.CVNSS
const alphabet = '0123456789ABCDEFGHIJKLMNOPQ'
const check = ok => { if (!ok) throw Error('Dữ liệu FFBila không hợp lệ') }

export function cell(symbol, phase) {
  check(Number.isInteger(symbol) && symbol >= 0 && symbol < 27 &&
        Number.isInteger(phase) && phase >= 0 && phase < 4)
  return (28 * symbol + 81 * phase) % 108
}

export function unpack(ring) {
  check(Array.isArray(ring) && ring.length % 2 === 0)
  const bytes = new Uint8Array(ring.length / 2)
  let high
  for (const [i,r] of ring.entries()) {
    check(Number.isInteger(r) && r >= 0 && r < 108 && r % 4 === i % 2)
    if (i % 2 === 0) high = 27 * (r % 27)
    else {
      const value = high + r % 27
      check(value <= 255)
      bytes[i >> 1] = value
    }
  }
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
}

export function project(text) {
  check(typeof text === 'string' && text.length <= 65536 && text.isWellFormed())
  const normalized = text.normalize('NFC')
  const cvnss = codec.encodeStrict(normalized)
  const ring = [], weights = []
  let digits = ''
  for (const b of new TextEncoder().encode(cvnss)) {
    for (const d of [Math.floor(b/27), b%27]) {
      digits += alphabet[d]
      ring.push(cell(d,ring.length%2))
      weights.push(Math.floor(d/9)-1, Math.floor(d/3)%3-1, d%3-1)
    }
  }
  return {profile:'B27-BYTEPAIR-v1',codec:codec.VERSION,lang:'vi-VN',
    text,normalized,cvnss,digits,weights,ring,
    reversible:codec.decodeStrict(unpack(ring)) === normalized}
}

// Keep original spelling when an acronym or an ambiguous syllable cannot round-trip.
export function speechText(packet) {
  const decoded = codec.decodeStrict(unpack(packet.ring))
  const original = packet.text.normalize('NFC')
  return decoded === original ? decoded : original
}

export function dotIR(packet,x) {
  check(Array.isArray(x) && x.length === packet.weights.length &&
    x.every(n=>Number.isInteger(n) && n>=-128 && n<=127))
  return {dialect:'bila.dot.v1',profile:'T5-MSB',x,weights:packet.weights}
}
