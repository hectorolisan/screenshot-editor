const EDITOR = 'https://hectorolisan.github.io/screenshot-editor/'
// some pages never finish loading
const LOAD_LIMIT = 15_000
// late fonts, images and entry animations
const SETTLE = 1_000

// captures on their way to a new editor tab, by tab id
const waiting = new Map()

const hostOf = (url) => {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

const show = async (id) => {
  const tab = await chrome.tabs.update(id, { active: true })
  await chrome.windows.update(tab.windowId, { focused: true })
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const loaded = (id) =>
  new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      chrome.tabs.onUpdated.removeListener(check)
      resolve()
    }
    const check = (tabId, { status }) => {
      if (tabId === id && status === 'complete') done()
    }
    const timer = setTimeout(done, LOAD_LIMIT)
    chrome.tabs.onUpdated.addListener(check)
  })

// false when the user has to click the icon instead
async function captureAlone(target, editor, ready) {
  try {
    await ready
    await wait(SETTLE)
    const tab = await chrome.tabs.get(target)
    if (!tab.active) return false
    const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' })
    // the capture shows whatever tab is on screen: drop it if the user moved to another one
    if (!(await chrome.tabs.get(target)).active) return false
    await chrome.tabs.sendMessage(editor, { type: 'capture', image, name: hostOf(tab.url) })
  } catch {
    return false
  }
  await chrome.storage.session.remove('pair')
  await show(editor)
  await chrome.tabs.remove(target)
  return true
}

async function warn(tabId) {
  await chrome.action.setBadgeText({ tabId, text: '!' })
  await chrome.action.setTitle({ tabId, title: 'El navegador no permite capturar esta página' })
}

chrome.action.onClicked.addListener(async (tab) => {
  // started first: the click only grants access to the tab on screen
  const capture = chrome.tabs
    .captureVisibleTab(tab.windowId, { format: 'png' })
    .then((image) => ({ type: 'capture', image, name: hostOf(tab.url) }))
  // handled below; avoids an unhandled rejection meanwhile
  capture.catch(() => {})

  const { pair } = await chrome.storage.session.get('pair')
  if (pair?.target === tab.id) {
    try {
      const message = await capture
      await chrome.tabs.sendMessage(pair.editor, message)
      await chrome.storage.session.remove('pair')
      return await show(pair.editor)
    } catch {
      // editor tab gone or capture refused: the new tab path deals with both
    }
  }

  // the editor loads behind while the browser encodes the image
  const editor = await chrome.tabs.create({ url: EDITOR, active: false, index: tab.index + 1, windowId: tab.windowId })
  waiting.set(editor.id, capture)
  try {
    await capture
  } catch {
    waiting.delete(editor.id)
    await chrome.tabs.remove(editor.id)
    return await warn(tab.id)
  }
  await show(editor.id)
})

chrome.runtime.onMessage.addListener((message, sender) => {
  const editor = sender.tab?.id
  if (sender.id !== chrome.runtime.id || editor === undefined) return
  void handle(message, editor).catch(() => {})
})

async function handle({ type, url }, editor) {
  if (type === 'ready') {
    const capture = waiting.get(editor)
    waiting.delete(editor)
    if (capture) await chrome.tabs.sendMessage(editor, await capture)
  }
  if (type === 'open' && /^https?:\/\//i.test(url)) {
    // first await: it needs the click behind this message, also when already granted
    const allowed = await chrome.permissions.request({ origins: ['<all_urls>'] }).catch(() => false)
    const target = await chrome.tabs.create({ url, openerTabId: editor })
    // listens before any other await: fast pages finish at once
    const ready = allowed && loaded(target.id)
    // session storage outlives the worker while the user prepares the page
    await chrome.storage.session.set({ pair: { editor, target: target.id } })
    if (!allowed || !(await captureAlone(target.id, editor, ready)))
      await chrome.tabs.sendMessage(editor, { type: 'manual' })
  }
  if (type === 'focus') {
    const { pair } = await chrome.storage.session.get('pair')
    if (pair?.editor === editor) await show(pair.target)
  }
}
