// Download game recordings to ignored paths.
// Local overrides take priority. Keep the last good copy if the site is offline.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import * as http from 'node:http'
import { dirname } from 'node:path'

const site = 'https://star-trek-enterprise.mensajay.chatgpt.site'
const media = [
  ['opening.mp4', 'films/First-Light-Widescreen-42s.mp4', '4a5205a4c1f63c24c2311b389fd05eb852070a6dd242d75e2273eeceb53b9451'],
]

const digest = (data) => createHash('sha256').update(data).digest('hex')
async function ensure([name, remote, expected]) {
  const file = 'public/' + name
  const stamp = '.cache/media/' + name + '.sha256'
  if (existsSync(file)) {
    if (!existsSync(stamp)) return
    const previous = readFileSync(stamp, 'utf8')
    if (previous === expected || digest(readFileSync(file)) !== previous) return
  }
  const temp = file + '.' + process.pid + '.part'
  try {
    console.log('Fetching ' + name + ' from the live game')
    const res = await fetch(site + '/' + remote, { signal: AbortSignal.timeout(45000) })
    if (!res.ok) throw Error('HTTP ' + res.status)
    const data = new Uint8Array(await res.arrayBuffer())
    if (digest(data) !== expected) throw Error('unexpected file contents')
    mkdirSync(dirname(file), { recursive: true })
    mkdirSync(dirname(stamp), { recursive: true })
    writeFileSync(temp, data)
    renameSync(temp, file)
    writeFileSync(stamp, expected)
  } catch (error) {
    console.warn('Optional ' + name + ' unavailable (' + error.message + '). The bridge still works.')
  } finally {
    rmSync(temp, { force: true })
  }
}

if (process.env.BRIDGE_MEDIA !== 'off') {
  http.setGlobalProxyFromEnv?.()
  await Promise.all(media.map(ensure))
}
