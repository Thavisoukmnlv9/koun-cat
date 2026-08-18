// Renders a stored journey into the page.
//
// `Our Journey.dc.html` is the authored page and stays the authored page: with
// no journey selected it is served exactly as it sits on disk. When a request
// names a journey, the three content regions — the postcard timeline, the
// album spreads and the letter — are swapped for that journey's rows, keeping
// the same markup shape so `support.js` keeps finding `[data-flip]`,
// `[data-spread]` and `[data-envelope]` where it expects them.

const ENVELOPE_PALETTE = {
  'cream-white': { body: 'linear-gradient(165deg,#F0E6D2,#E4D7BC)', flap: '#E8DBC1' },
  linen: { body: 'linear-gradient(165deg,#F5EFE2,#E7DECB)', flap: '#EDE3D0' },
  clay: { body: 'linear-gradient(165deg,#E7D3C4,#D8BFAB)', flap: '#E0C8B6' },
  sage: { body: 'linear-gradient(165deg,#E4E7D6,#CFD5BC)', flap: '#DBE0C9' },
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Find the element that opens at `openIndex` and return the offsets of its
 * whole span, counting nested tags of the same name.
 */
function elementSpan(html, openIndex, tag) {
  const open = new RegExp(`<${tag}[\\s>]`, 'g')
  const close = new RegExp(`</${tag}>`, 'g')
  let depth = 0
  let cursor = openIndex
  while (cursor < html.length) {
    open.lastIndex = cursor
    close.lastIndex = cursor
    const nextOpen = open.exec(html)
    const nextClose = close.exec(html)
    if (!nextClose) return null
    if (nextOpen && nextOpen.index < nextClose.index) {
      depth += 1
      cursor = nextOpen.index + 1
    } else {
      depth -= 1
      cursor = nextClose.index + nextClose[0].length
      if (depth === 0) return { start: openIndex, end: cursor }
    }
  }
  return null
}

/** Offsets covering every sibling element matching `marker`, first to last. */
function siblingsSpan(html, marker, tag, from = 0) {
  const spans = []
  let cursor = from
  for (;;) {
    const index = html.indexOf(marker, cursor)
    if (index === -1) break
    const span = elementSpan(html, index, tag)
    if (!span) break
    spans.push(span)
    cursor = span.end
  }
  if (!spans.length) return null
  return { start: spans[0].start, end: spans[spans.length - 1].end }
}

function renderPostcard(postcard, position) {
  const leading = position % 2 === 1
  const alignSelf = leading ? 'flex-start' : 'flex-end'
  const restingRotation = leading ? -7 : 6
  return `
      <article data-reveal="" data-rot="${escapeHtml(postcard.rotationDegrees)}" data-screen-label="${escapeHtml(postcard.numberLabel)}" data-postcard-id="${escapeHtml(postcard.slug)}" style="align-self:${alignSelf};width:min(88vw,430px);perspective:1600px;opacity:0;transform:translateY(40px) rotate(${restingRotation}deg);transition:opacity 1s ease,transform 1.2s cubic-bezier(.2,.75,.2,1);">
        <div data-flip="" style="position:relative;transform-style:preserve-3d;transition:transform 1s cubic-bezier(.4,.05,.2,1);cursor:pointer;">
          <div style="position:relative;background:linear-gradient(160deg,#FCF9F1,#F3ECDC);padding:20px 20px 24px;box-shadow:0 1px 0 rgba(0,0,0,.05),0 22px 38px -24px rgba(70,50,30,.5);backface-visibility:hidden;">
            <div style="position:absolute;top:-14px;left:22px;width:92px;height:26px;background:rgba(228,214,183,.68);backface-visibility:hidden;box-shadow:0 2px 5px rgba(70,50,30,.15);transform:rotate(-5deg);"></div>
            <div style="position:absolute;top:-12px;right:18px;width:80px;height:24px;background:rgba(228,214,183,.6);backface-visibility:hidden;box-shadow:0 2px 5px rgba(70,50,30,.14);transform:rotate(6deg);"></div>
            <img src="${escapeHtml(postcard.imageUrl)}" alt="${escapeHtml(postcard.title)}" style="display:block;width:100%;aspect-ratio:3/4;object-fit:cover;background:#E8E0D0;" />
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-top:16px;font-family:'Courier Prime',monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#96856B;">
              <span data-date="">${escapeHtml(postcard.dateLabel)}</span><span>${escapeHtml(postcard.location)}</span>
            </div>
            <h2 style="margin:8px 0 6px;font-family:'Caveat',cursive;font-weight:600;font-size:34px;line-height:1.05;color:#2E2921;">${escapeHtml(postcard.title)}</h2>
            <p style="margin:14px 0 0;font-family:'Courier Prime',monospace;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#B4523F;">ແຕະເພື່ອອ່ານດ້ານຫຼັງ</p>
          </div>
          <div style="position:absolute;inset:0;background:linear-gradient(160deg,#F7F1E3,#EFE6D2);padding:26px 26px 24px;box-shadow:0 22px 38px -24px rgba(70,50,30,.5);backface-visibility:hidden;transform:rotateY(180deg);display:flex;flex-direction:column;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px dashed rgba(150,128,96,.5);padding-bottom:10px;font-family:'Courier Prime',monospace;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#96856B;white-space:nowrap;">
              <span>ໄປສະນີບັດເລກທີ&nbsp;${escapeHtml(postcard.numberLabel)}</span>
              <span style="border:1px solid rgba(180,82,63,.5);padding:4px 7px;color:#B4523F;white-space:nowrap;">${escapeHtml(postcard.stampLabel)}</span>
            </div>
            <p style="margin:20px 0 0;font-family:'Caveat',cursive;font-size:clamp(22px,3vw,27px);line-height:1.38;color:#3A342B;text-wrap:pretty;">${escapeHtml(postcard.noteContent)}</p>
          </div>
        </div>
      </article>`
}

function renderAlbumSpread(spread, index) {
  return `
      <div data-spread="${index}" data-spread-id="${escapeHtml(spread.slug)}" style="position:absolute;inset:0;${index === 0 ? '' : 'display:none;'}">
        <div style="position:absolute;top:8px;bottom:8px;left:8px;width:calc(50% - 12px);background:linear-gradient(160deg,#F7F1E3,#EDE4D0);box-shadow:inset -16px 0 24px -16px rgba(70,50,30,.4);box-sizing:border-box;padding:clamp(18px,2.8vw,34px);display:flex;flex-direction:column;justify-content:center;gap:12px;">
          <p style="margin:0;font-family:'Courier Prime',monospace;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#96856B;white-space:nowrap;">${escapeHtml(spread.plateLabel)}</p>
          <p style="margin:0;font-family:'Caveat',cursive;font-size:clamp(20px,2.6vw,29px);line-height:1.35;color:#6B6152;text-wrap:pretty;">${escapeHtml(spread.leftPageText)}</p>
        </div>
        <div data-page-right="" style="position:absolute;top:8px;bottom:8px;right:8px;width:calc(50% - 12px);background:linear-gradient(200deg,#FCF9F1,#F2EBDA);box-shadow:inset 16px 0 24px -16px rgba(70,50,30,.4),0 10px 26px -16px rgba(70,50,30,.5);box-sizing:border-box;padding:clamp(14px,2.1vw,24px);display:flex;flex-direction:column;gap:10px;transform-origin:left center;">
          <div style="flex:1;min-height:0;display:flex;">
            <img src="${escapeHtml(spread.rightPageImageUrl)}" alt="${escapeHtml(spread.plateLabel)}" style="display:block;width:100%;height:100%;object-fit:cover;background:#E8E0D0;" />
          </div>
          <p style="margin:0;font-family:'Courier Prime',monospace;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#96856B;white-space:nowrap;">${escapeHtml(spread.plateLabel)}</p>
        </div>
      </div>`
}

function renderLetter(letter) {
  const palette = ENVELOPE_PALETTE[letter.envelopeColor] ?? ENVELOPE_PALETTE['cream-white']
  return `<div data-envelope="" data-letter-id="${escapeHtml(letter.slug)}" role="button" tabindex="0" aria-label="ເປີດຈົດໝາຍ" style="position:relative;width:min(92vw,520px);cursor:pointer;">
      <div style="position:relative;background:${palette.body};padding:clamp(28px,5vw,44px);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 26px 44px -26px rgba(70,50,30,.55);overflow:hidden;">
        <div data-flap="" style="position:absolute;top:0;left:0;right:0;height:0;border-left:calc(min(92vw,520px)/2) solid transparent;border-right:calc(min(92vw,520px)/2) solid transparent;border-top:130px solid ${palette.flap};transform-origin:top center;transition:transform 1s cubic-bezier(.5,.02,.2,1),opacity .6s ease;z-index:3;filter:drop-shadow(0 6px 10px rgba(70,50,30,.16));"></div>
        <div data-letter="" style="position:relative;z-index:2;background:#FCF9F1;padding:clamp(24px,4vw,38px);box-shadow:0 14px 24px -18px rgba(70,50,30,.5);transform:translateY(14px);opacity:.999;transition:transform 1s cubic-bezier(.2,.75,.2,1);">
          <p style="margin:0;font-family:'Courier Prime',monospace;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#96856B;">${escapeHtml(letter.greeting)}</p>
          <p data-question="" style="margin:18px 0 0;font-family:'Caveat',cursive;font-size:clamp(30px,5.2vw,46px);line-height:1.2;color:#2E2921;text-wrap:pretty;">${escapeHtml(letter.questionText)}</p>
          <p style="margin:16px 0 0;font-size:clamp(16px,2vw,19px);line-height:1.6;color:#5A5142;font-style:italic;text-wrap:pretty;">${escapeHtml(letter.mainMessage)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:26px;">
            <span style="font-family:'Courier Prime',monospace;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#FCF9F1;background:#B4523F;padding:12px 18px;white-space:nowrap;">${escapeHtml(letter.button1Label)}</span>
            <span style="font-family:'Courier Prime',monospace;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#B4523F;border:1px solid rgba(180,82,63,.45);padding:12px 18px;white-space:nowrap;">${escapeHtml(letter.button2Label)}</span>
          </div>
        </div>
      </div>
    </div>`
}

function replaceSpan(html, span, replacement) {
  if (!span) return html
  return html.slice(0, span.start) + replacement + html.slice(span.end)
}

/**
 * Swap the page's authored content for `journey`'s rows. Regions with no rows
 * are left as authored, so a journey holding only postcards still shows the
 * album and letter it was written with.
 */
export function renderJourney(html, journey) {
  if (!journey) return html
  let output = html

  if (journey.letter) {
    const at = output.indexOf('<div data-envelope=')
    if (at !== -1) {
      output = replaceSpan(output, elementSpan(output, at, 'div'), renderLetter(journey.letter))
    }
  }

  if (journey.albumSpreads.length) {
    const spreads = siblingsSpan(output, '<div data-spread=', 'div')
    const markup = journey.albumSpreads
      .map((spread, index) => renderAlbumSpread(spread, index))
      .join('')
    output = replaceSpan(output, spreads, `${markup}\n      `)
  }

  if (journey.postcards.length) {
    const articles = siblingsSpan(output, '<article data-reveal=', 'article')
    const markup = journey.postcards
      .map((postcard, index) => renderPostcard(postcard, index + 1))
      .join('')
    output = replaceSpan(output, articles, `${markup}\n\n    `)
  }

  return output.replace('<body>', `<body data-journey-id="${escapeHtml(journey.id)}">`)
}
