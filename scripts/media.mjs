// Only the recordings live outside the repository. Local overrides take precedence.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import * as http from 'node:http'
import { dirname } from 'node:path'

const site = 'https://star-trek-enterprise.mensajay.chatgpt.site'
const media = JSON.parse(readFileSync(new URL('./recordings.json', import.meta.url), 'utf8'))
const complete = process.argv.includes('--gallery')
const opening = 'wide-42.mp4'
const digest = (data) => createHash('sha256').update(data).digest('hex')

async function ensure(name, { remote, sha256 }, cached) {
  const file = 'public/' + name
  const stamp = '.cache/media/' + name + '.sha256'
  if (existsSync(file)) {
    if (!existsSync(stamp)) return
    const previous = readFileSync(stamp, 'utf8')
    if (previous === sha256 || digest(readFileSync(file)) !== previous) return
  }
  const temp = file + '.' + process.pid + '.part'
  try {
    let data
    if (cached && existsSync(cached)) {
      const copy = readFileSync(cached)
      if (digest(copy) === sha256) data = copy
    }
    if (!data) {
      console.log('Fetching ' + name + ' from the live game')
      const res = await fetch(site + '/films/' + remote, { signal: AbortSignal.timeout(90000) })
      if (!res.ok) throw Error('HTTP ' + res.status)
      data = new Uint8Array(await res.arrayBuffer())
      if (digest(data) !== sha256) throw Error('unexpected file contents')
    }
    mkdirSync(dirname(file), { recursive: true })
    mkdirSync(dirname(stamp), { recursive: true })
    writeFileSync(temp, data)
    renameSync(temp, file)
    writeFileSync(stamp, sha256)
  } catch (error) {
    console.warn('Optional ' + name + ' unavailable (' + error.message + '). The bridge still works.')
    if (complete) process.exitCode = 1
  } finally {
    rmSync(temp, { force: true })
  }
}

if (process.env.BRIDGE_MEDIA !== 'off') {
  http.setGlobalProxyFromEnv?.()
  await ensure('opening.mp4', media[opening], 'public/watch/' + opening)
  if (complete) {
    // Keep peak memory modest on smaller laptops.
    const entries = Object.entries(media)
    for (let i = 0; i < entries.length; i += 2)
      await Promise.all(
        entries
          .slice(i, i + 2)
          .map(([name, video]) =>
            ensure('watch/' + name, video, name === opening ? 'public/opening.mp4' : null),
          ),
      )
  }
}
