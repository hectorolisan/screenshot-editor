import { beforeEach, expect, it, vi } from 'vitest'

const flush = () => new Promise((resolve) => setTimeout(resolve))
let session, click, message, chrome

beforeEach(async () => {
  session = {}
  let id = 100
  chrome = {
    runtime: { id: 'ext', onMessage: { addListener: (f) => (message = f) } },
    action: { onClicked: { addListener: (f) => (click = f) }, setBadgeText: vi.fn(), setTitle: vi.fn() },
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
  expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, capture)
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
