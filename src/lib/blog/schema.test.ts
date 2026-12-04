import { describe, expect, it } from 'vitest'
import { assertPairs, BlogValidationError, parsePost, parsePostPath } from './schema'

const valid = `---
title: テスト記事
description: 説明
category: security
tags: [passkey, webauthn]
topics: [passkey]
publishedAt: 2026-12-04
---

# テスト記事

本文
`

describe('parsePost', () => {
  it('parses a valid post and strips the leading h1', () => {
    const post = parsePost(valid, 'test-post', 'ja', ['passkey'])
    expect(post.title).toBe('テスト記事')
    expect(post.tags).toEqual(['passkey', 'webauthn'])
    expect(post.updatedAt).toBe('2026-12-04')
    expect(post.body).toBe('本文')
  })

  it('rejects unknown tags', () => {
    expect(() => parsePost(valid.replace('webauthn', 'random-tag'), 'test-post', 'ja')).toThrow(BlogValidationError)
  })

  it('rejects unknown topics', () => {
    expect(() => parsePost(valid, 'test-post', 'ja', ['sorting'])).toThrow(/topics/)
  })

  it('rejects invalid category and slug', () => {
    expect(() => parsePost(valid.replace('security', 'misc'), 'test-post', 'ja')).toThrow(/category/)
    expect(() => parsePost(valid, 'Bad_Slug', 'ja')).toThrow(/slug/)
  })

  it('requires description', () => {
    expect(() => parsePost(valid.replace('description: 説明\n', ''), 'test-post', 'ja')).toThrow(/description/)
  })
})

describe('assertPairs', () => {
  it('fails when a translation is missing', () => {
    const ja = parsePost(valid, 'a', 'ja')
    expect(() => assertPairs([ja])).toThrow(/en\/a\.md/)
    expect(() => assertPairs([ja, { ...ja, lang: 'en' }])).not.toThrow()
  })
})

describe('parsePostPath', () => {
  it('extracts lang and slug', () => {
    expect(parsePostPath('/src/content/blog/en/hello-world.md')).toEqual({ lang: 'en', slug: 'hello-world' })
    expect(parsePostPath('/src/content/blog/fr/x.md')).toBeNull()
  })
})
