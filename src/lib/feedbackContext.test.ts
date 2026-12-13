import { afterEach, describe, expect, it } from 'vitest'
import {
  browserName,
  buildFeedbackContext,
  CONSOLE_ERROR_WINDOW_MS,
  DEFAULT_SWITCHES,
  MAX_CONSOLE_ERRORS,
  postIdOf,
  recentConsoleErrors,
  recordConsoleError,
  noteSignedIn,
  resetConsoleErrors,
  type ContextSnapshot,
} from './feedbackContext'

const snapshot = (over: Partial<ContextSnapshot> = {}): ContextSnapshot => ({
  pathname: '/campaigns/c1/posts/p1',
  screen: 'post',
  locale: 'en',
  timeZone: 'Europe/Kyiv',
  viewport: { width: 1440, height: 900 },
  uiVersion: '2026.12.13',
  ...over,
})

afterEach(() => resetConsoleErrors())

describe('buildFeedbackContext', () => {
  it('sends references and environment', () => {
    expect(
      buildFeedbackContext(snapshot({ traceId: 't1' }), DEFAULT_SWITCHES, [
        'TypeError: x',
      ]),
    ).toEqual({
      route: '/campaigns/c1/posts/p1',
      screen: 'post',
      campaign_id: 'c1',
      post_id: 'p1',
      ui_version: '2026.12.13',
      viewport: '1440x900',
      locale: 'en',
      tz: 'Europe/Kyiv',
      console_errors: ['TypeError: x'],
      sentry_trace_id: 't1',
      include_post: true,
      include_errors: true,
      include_recent_actions: true,
      include_replay: false,
    })
  })

  it('leaves out what the switches turn off', () => {
    const context = buildFeedbackContext(
      snapshot(),
      { includePost: false, includeErrors: false, includeRecentActions: false },
      ['TypeError: x'],
    )
    expect(context.post_id).toBeUndefined()
    expect(context.console_errors).toBeUndefined()
    expect(context).toMatchObject({
      include_post: false,
      include_errors: false,
      include_recent_actions: false,
    })
  })

  it('asks for no post where there is none', () => {
    const context = buildFeedbackContext(
      snapshot({ pathname: '/ideas', screen: 'ideas' }),
      DEFAULT_SWITCHES,
      [],
    )
    expect(context.include_post).toBe(false)
    expect(context.campaign_id).toBeUndefined()
  })

  it('never carries a field value, the query string or anything off the list', () => {
    // A typed search sits in the query string, and the form's values are
    // in the DOM: neither may reach the context.
    window.history.replaceState(null, '', '/ideas?q=secret+launch')
    const input = document.createElement('input')
    input.value = 'my password'
    document.body.append(input)
    const context = buildFeedbackContext(
      snapshot({ pathname: window.location.pathname }),
      DEFAULT_SWITCHES,
      [],
    )
    input.remove()
    const wire = JSON.stringify(context)
    expect(wire).not.toContain('secret')
    expect(wire).not.toContain('password')
    expect(Object.keys(context).sort()).toEqual(
      [
        'include_errors',
        'include_post',
        'include_recent_actions',
        'include_replay',
        'locale',
        'route',
        'screen',
        'tz',
        'ui_version',
        'viewport',
      ].sort(),
    )
  })
})

describe('the console error buffer', () => {
  it('drops one account’s errors when another signs in', () => {
    noteSignedIn('u1')
    recordConsoleError('u1’s error')
    noteSignedIn('u1')
    expect(recentConsoleErrors()).toEqual(['u1’s error'])
    noteSignedIn('u2')
    expect(recentConsoleErrors()).toEqual([])
  })

  it('keeps the last 20', () => {
    for (let i = 0; i < 25; i++) recordConsoleError(`e${i}`, 1_000)
    const kept = recentConsoleErrors(1_000)
    expect(kept).toHaveLength(MAX_CONSOLE_ERRORS)
    expect(kept[0]).toBe('e5')
    expect(kept[kept.length - 1]).toBe('e24')
  })

  it('forgets errors older than five minutes', () => {
    recordConsoleError('old', 0)
    recordConsoleError('new', CONSOLE_ERROR_WINDOW_MS)
    expect(recentConsoleErrors(CONSOLE_ERROR_WINDOW_MS + 1)).toEqual(['new'])
  })

  it('ignores blank errors and cuts long ones', () => {
    recordConsoleError('   ')
    recordConsoleError('x'.repeat(2_000))
    const kept = recentConsoleErrors()
    expect(kept).toHaveLength(1)
    expect(kept[0]).toHaveLength(500)
  })
})

describe('postIdOf / browserName', () => {
  it('finds the post in a path', () => {
    expect(postIdOf('/campaigns/c1/posts/p%201/edit')).toBe('p 1')
    expect(postIdOf('/posts')).toBeNull()
  })

  it('names the common browsers, Edge before Chrome', () => {
    expect(
      browserName(
        'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0',
      ),
    ).toBe('Edge')
    expect(
      browserName(
        'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
      ),
    ).toBe('Safari')
    expect(browserName('curl/8.0')).toBeNull()
  })
})
