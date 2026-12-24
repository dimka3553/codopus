// Every chat read, a few at once on half of the computer's cores
import { availableParallelism, cpus } from 'node:os'
import { Worker } from 'node:worker_threads'

/** Each agent's stretches, and how many files couldn't be read. `onRead` hears how much is read, from 0 to 1 */
export const readAll = async (files, onRead = () => {}) => {
  const agents = []
  const size = files.reduce((sum, file) => sum + file.size, 0)
  let [next, read, failed] = [0, 0, 0]
  const cores = availableParallelism?.() ?? cpus().length
  const most = Math.min(files.length, Math.max(1, Math.min(8, Math.floor(cores / 2))))
  await Promise.all(Array.from({ length: most }, () => new Promise((done, fail) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url))
    const give = () => {
      if (next < files.length) worker.postMessage(files[next++])
      else worker.terminate().then(done, done)
    }
    worker.on('error', fail)
    worker.on('message', message => {
      onRead(Math.min(1, (read += message.bytes) / size))
      if (!message.agents) return
      agents.push(...message.agents)
      if (message.failed) failed += 1
      give()
    })
    give()
  })))
  return { agents, failed }
}
