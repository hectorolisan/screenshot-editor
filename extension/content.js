// bridge between the editor page and the extension; the page cannot reach it directly in Firefox
document.documentElement.dataset.screenshotEditor = chrome.runtime.getManifest().version

const TYPES = ['ready', 'open', 'focus']

addEventListener('message', ({ source, origin, data }) => {
  if (source !== window || origin !== location.origin || data?.from !== 'screenshot-editor-web') return
  if (TYPES.includes(data.type)) chrome.runtime.sendMessage({ type: data.type, url: String(data.url ?? '') })
})

chrome.runtime.onMessage.addListener(({ type, image, name }) => {
  if (type === 'capture' || type === 'manual')
    postMessage({ from: 'screenshot-editor-extension', type, image, name }, location.origin)
})
