// Safari expects byte-range support from its video source. Serve it a
// local, seekable Blob when the host only returns complete MP4 responses.
(() => {
  const ua = navigator.userAgent
  const appleTouch = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const apple = appleTouch || (/Safari/.test(ua) && !/Chrome|Chromium|Android|Edg\//.test(ua))
  let pending, currentURL, loaded
  function load(video, file, ready, failed) {
    pending?.abort()
    const job = pending = new AbortController()
    loaded = null
    video.pause()
    if (currentURL) URL.revokeObjectURL(currentURL)
    currentURL = null
    if (!apple) {
      if (video.getAttribute('src') !== file) video.src = file
      ready()
      return
    }
    video.removeAttribute('src')
    video.load()
    fetch(file, {signal: job.signal}).then(r => {
      if (!r.ok) throw Error('Film unavailable')
      return r.blob()
    }).then(blob => {
      if (job.signal.aborted) return
      loaded = new File([blob], file.split('/').pop(), {type:'video/mp4'})
      currentURL = URL.createObjectURL(loaded)
      video.src = currentURL
      ready()
    }).catch(e => {
      if (job.signal.aborted) return
      video.src = file
      ready()
      video.addEventListener('error', () => { if (!job.signal.aborted) failed() }, {once:true})
    })
  }
  window.firstLight = { load, appleTouch, file: () => loaded }
})()
