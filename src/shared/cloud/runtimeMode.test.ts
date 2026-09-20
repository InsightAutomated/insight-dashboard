import { describe, expect, it } from 'vitest'
import { resolveRuntimeMode } from './runtimeMode'

describe('hosted configuration policy', () => {
  it('fails closed when production Supabase configuration is missing', () => {
    expect(resolveRuntimeMode({ production: true })).toMatchObject({ mode: 'configuration-error' })
    expect(resolveRuntimeMode({ production: true, localOnly: 'true' })).toMatchObject({ mode: 'configuration-error' })
  })

  it('allows only an explicit local-only development path', () => {
    expect(resolveRuntimeMode({ production: false })).toMatchObject({ mode: 'configuration-error' })
    expect(resolveRuntimeMode({ production: false, localOnly: 'true' })).toEqual({ mode: 'local-development' })
  })

  it('requires both public Supabase values', () => {
    expect(resolveRuntimeMode({ production: true, supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'anon' })).toEqual({ mode: 'cloud' })
    expect(resolveRuntimeMode({ production: true, supabaseUrl: 'https://example.supabase.co' })).toMatchObject({ mode: 'configuration-error' })
  })
})
