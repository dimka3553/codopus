import { parentPort } from 'node:worker_threads'

import { readChat } from './read.js'

parentPort.on('message', async file => {
  let bytes = 0
  const onBytes = more => {
    bytes += more
    if (bytes < 1 << 25) return
    parentPort.postMessage({ bytes })
    bytes = 0
  }
  try {
    parentPort.postMessage({ agents: await readChat(file, onBytes), bytes })
  } catch {
    parentPort.postMessage({ agents: [], failed: true, bytes })
  }
})
