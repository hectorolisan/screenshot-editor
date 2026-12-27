const EDITOR = 'https://hectorolisan.github.io/screenshot-editor/'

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
    const target = await chrome.tabs.create({ url, openerTabId: editor })
    // session storage outlives the worker while the user prepares the page
    await chrome.storage.session.set({ pair: { editor, target: target.id } })
  }
  if (type === 'focus') {
    const { pair } = await chrome.storage.session.get('pair')
    if (pair?.editor === editor) await show(pair.target)
  }
}
