// Match the local Gregorian date used by PuzzleBook. The static sample remains
// playable without JS, for bad clocks and beyond the published catalog.
const now = new Date()
const padded = n => String(n).padStart(2, '0')
const day = [now.getFullYear(), padded(now.getMonth()+1), padded(now.getDate())].join('-')
if (day >= '2026-11-01' && day <= '2031-12-31') {
  for (const link of document.querySelectorAll('[data-tier]')) {
    link.href = 'https://seedplot-game.web.app/c/' + day + '-' + link.dataset.tier + '?via=web'
  }
}
