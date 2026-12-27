import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const flush = () => new Promise((resolve) => setTimeout(resolve))
let session, click, message, updated, chrome

beforeEach(async () => {
  session = {}
  let id = 100
  chrome = {
    runtime: { id: 'ext', onMessage: { addListener: (f) => (message = f) } },
    action: { onClicked: { addListener: (f) => (click = f) }, setBadgeText: vi.fn(), setTitle: vi.fn() },
    permissions: { request: vi.fn(async () => false) },
    windows: { update: vi.fn() },
    storage: {
      session: {
        get: async () => ({ ...session }),
        set: async (value) => void Object.assign(session, value),
        remove: async (key) => void delete session[key],
      },
    },
    tabs: {
      captureVisibleTab: vi.fn(async () => 'data:image/png;base64,AA'),
      create: vi.fn(async () => ({ id: ++id })),
      update: vi.fn(async (tab) => ({ id: tab, windowId: 1 })),
      get: vi.fn(async (tab) => ({ id: tab, windowId: 1, active: true, url: 'https://web.com/a' })),
      onUpdated: { addListener: (f) => (updated = f), removeListener: vi.fn() },
      remove: vi.fn(),
      sendMessage: vi.fn(),
    },
  }
  vi.stubGlobal('chrome', chrome)
  vi.resetModules()
  await import('../extension/background.js')
})

const tab = { id: 1, index: 0, windowId: 1, url: 'https://web.com/a' }
const from = (id) => ({ id: 'ext', tab: { id } })
const capture = { type: 'capture', image: 'data:image/png;base64,AA', name: 'web.com' }

it('opens the editor and hands the capture over once it is ready', async () => {
  await click(tab)
  expect(chrome.tabs.sendMessage).not.toHaveBeenCalled()
  message({ type: 'ready' }, from(101))
  await flush()
  expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(101, capture)
})

it('returns the capture to the editor tab that asked for the URL', async () => {
  message({ type: 'open', url: 'https://web.com' }, from(7))
  await flush()
  await click({ ...tab, id: 101 })
  expect(chrome.tabs.sendMessage.mock.calls).toEqual([
    [7, { type: 'manual' }],
    [7, capture],
  ])
  expect(chrome.tabs.create).toHaveBeenCalledTimes(1)
  expect(session.pair).toBeUndefined()
})

it('opens a new editor when the one that asked is gone', async () => {
  message({ type: 'open', url: 'https://web.com' }, from(7))
  await flush()
  chrome.tabs.sendMessage.mockRejectedValueOnce(new Error('no tab'))
  await click({ ...tab, id: 101 })
  expect(chrome.tabs.create).toHaveBeenCalledTimes(2)
})

describe('automatic capture', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    chrome.permissions.request.mockResolvedValue(true)
  })
  afterEach(() => vi.useRealTimers())

  const open = async () => {
    message({ type: 'open', url: 'https://web.com' }, from(7))
    await vi.advanceTimersByTimeAsync(0)
  }

  it('captures the loaded page and closes its tab', async () => {
    await open()
    await vi.advanceTimersByTimeAsync(5000)
    expect(chrome.tabs.captureVisibleTab).not.toHaveBeenCalled()
    updated(101, { status: 'complete' })
    await vi.advanceTimersByTimeAsync(1000)
    expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, capture)
    expect(chrome.tabs.remove).toHaveBeenCalledExactlyOnceWith(101)
    expect(session.pair).toBeUndefined()
  })

  it('does not miss pages that load at once', async () => {
    const { set } = chrome.storage.session
    chrome.storage.session.set = async (value) => {
      updated(101, { status: 'complete' })
      return set(value)
    }
    await open()
    await vi.advanceTimersByTimeAsync(1000)
    expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, capture)
  })

  it('captures pages that never finish loading', async () => {
    await open()
    await vi.advanceTimersByTimeAsync(16_000)
    expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, capture)
  })

  it.each([
    ['before', [false]],
    ['during', [true, false]],
  ])('never hands over another tab when the user leaves %s the capture', async (_, active) => {
    for (const value of active) chrome.tabs.get.mockResolvedValueOnce({ id: 101, windowId: 1, active: value })
    await open()
    updated(101, { status: 'complete' })
    await vi.advanceTimersByTimeAsync(1000)
    expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, { type: 'manual' })
    expect(chrome.tabs.remove).not.toHaveBeenCalled()
  })
})

it('warns on pages the browser refuses to capture', async () => {
  chrome.tabs.captureVisibleTab.mockRejectedValueOnce(new Error('denied'))
  await click(tab)
  expect(chrome.tabs.remove).toHaveBeenCalledWith(101)
  expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ tabId: 1, text: '!' })
})

it('ignores unsafe URLs and foreign senders', async () => {
  message({ type: 'open', url: 'javascript:alert(1)' }, from(7))
  message({ type: 'open', url: 'https://web.com' }, { id: 'other', tab: { id: 7 } })
  await flush()
  expect(chrome.tabs.create).not.toHaveBeenCalled()
})
