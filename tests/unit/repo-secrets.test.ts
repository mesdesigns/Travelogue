// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// Nothing that identifies or unlocks a server may be committed: the Supabase address and public key are repository
// variables (GitHub) or .env.local (ignored). This test reads every tracked and not-ignored file, so it also catches a
// secret that was only just created and not committed yet.
const root = process.cwd()
const files = (() => {
  try {
    return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
  } catch { return null }
})()

const PATTERNS: [string, RegExp][] = [
  ['a JWT (Supabase keys are JWTs)', /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/],
  ['a Supabase secret key', new RegExp('sb_' + 'secret_[A-Za-z0-9_-]{8,}')],
  ['a Supabase publishable key', new RegExp('sb_' + 'publishable_[A-Za-z0-9_-]{8,}')],
  ['a Supabase personal access token', new RegExp('sbp_' + '[a-f0-9]{30,}')],
  ['a service role key', new RegExp('service' + '_role[\'"`]?\\s*[:=]\\s*[\'"`]?eyJ')],
  ['a private key', new RegExp('-----BEGIN [A-Z ]*PRIVATE ' + 'KEY-----')],
  ['a GitHub token', new RegExp('gh[pousr]_' + '[A-Za-z0-9]{30,}')],
  ['an AWS key id', new RegExp('AK' + 'IA[0-9A-Z]{16}')],
  ['a real Supabase project address', new RegExp('https://[a-z0-9]{20}\\.supabase' + '\\.co')],
  ['a password assignment', /(password|passwd|secret)\s*[:=]\s*['"](?=[^'"\s]*[\d!@#$%^&*])[^'"\s]{8,}['"]/i],
]
const SKIP = [/^package-lock\.json$/, /^tests\/unit\/repo-secrets\.test\.ts$/, /\.(png|jpg|jpeg|webp|ico|woff2?|svg)$/i]

describe.skipIf(!files)('the repository holds no secrets', () => {
  const list = (files ?? []).filter((f) => !SKIP.some((re) => re.test(f)) && existsSync(join(root, f)))
  it('has files to look at', () => { expect(list.length).toBeGreaterThan(50) })
  for (const [what, re] of PATTERNS) {
    it(`contains no ${what}`, () => {
      // made-up passwords in test fixtures are fine; real-looking keys are not fine anywhere
      const hits = list.filter((f) => !(what === 'a password assignment' && f.startsWith('tests/')) && re.test(readFileSync(join(root, f), 'utf8')))
      expect(hits, `found ${what} in: ${hits.join(', ')}`).toEqual([])
    })
  }
  it('commits no environment files (only the empty example)', () => {
    const env = (files ?? []).filter((f) => /(^|\/)\.env(\..*)?$/.test(f) && !/\.example$/.test(f))
    expect(env).toEqual([])
  })
  it('ignores local environment files, keys and certificates', () => {
    const ignored = readFileSync(join(root, '.gitignore'), 'utf8')
    for (const entry of ['.env', '.env.*', '*.pem', '*.key']) expect(ignored.split('\n')).toContain(entry)
  })
  it('never puts a service role key anywhere the browser bundle reads it', () => {
    const src = list.filter((f) => f.startsWith('src/')).map((f) => readFileSync(join(root, f), 'utf8')).join('\n')
    expect(src).not.toMatch(/service_role/i)
  })
})
