import type { PayoutReceipt } from './services/payout-receipt-service';

const dark = '#193b2c';
const gold = '#c69b17';
const muted = '#687c70';
const cream = '#ffffff';
const rule = '#d8ddd5';

export async function createPayoutReceiptImage(
  receipt: PayoutReceipt,
): Promise<{ svg: string; png: Blob }> {
  const [logo, font] = await Promise.all([
    fetchDataUrl('/playtives-logo-mark.png'),
    fetchDataUrl('/Geist-latin.woff2'),
  ]);
  const svg = payoutReceiptSvg(receipt, logo, font);
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not render payout receipt'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare payout image');
    context.drawImage(image, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not create PNG'))),
        'image/png',
      ),
    );
    return { svg, png };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function payoutReceiptSvg(receipt: PayoutReceipt, logo: string, font: string): string {
  const hasProfit = receipt.profitPaidMinorUnits > 0;
  const hasCapital = receipt.capitalReturnedMinorUnits > 0;
  const firstName = receipt.memberName.trim().split(/\s+/)[0] || 'member';
  const hero =
    hasProfit && hasCapital
      ? receipt.totalPaidMinorUnits
      : hasProfit
        ? receipt.profitPaidMinorUnits
        : receipt.capitalReturnedMinorUnits;
  const heroAmount = money(hero, true);
  const totalAmount = money(receipt.totalPaidMinorUnits, true);
  const rows = [
    ['Paid to', receipt.memberName],
    ['Units held', String(receipt.units)],
    ['Amount co-funded', money(receipt.amountCoFundedMinorUnits, true)],
    [
      hasCapital ? 'Capital returned' : 'Capital',
      hasCapital ? money(receipt.capitalReturnedMinorUnits, true) : 'Still working',
    ],
    ...(hasProfit ? [['Profit share paid', money(receipt.profitPaidMinorUnits, true)]] : []),
    ['Receipt no.', receipt.receiptNo],
  ];
  const titleLines = wrap(receipt.opportunityTitle, 42, 2);
  const rowMarkup = rows
    .map(([label, value], index) => {
      const y = 762 + index * 46;
      return `<text x="192" y="${y}" class="row muted">${escape(label)}</text><line x1="${Math.min(480, 210 + label.length * 11)}" y1="${y - 5}" x2="700" y2="${y - 5}" stroke="${rule}" stroke-width="1.5" stroke-dasharray="2 4"/><text x="888" y="${y}" text-anchor="end" class="row strong"${value.length > 28 ? ' textLength="340" lengthAdjust="spacingAndGlyphs"' : ''}>${escape(value)}</text>`;
    })
    .join('');
  const rate =
    receipt.ratePercent == null
      ? ''
      : `${Number(receipt.ratePercent.toFixed(2))}% on ${money(hasCapital ? receipt.amountCoFundedMinorUnits : receipt.capitalWorkingMinorUnits, true)} ${hasCapital ? 'co-funded' : 'still working'}`;
  const note = hasCapital ? '' : 'Your capital stays invested until maturity.';
  const title = titleLines
    .map(
      (line, index) =>
        `<text x="192" y="${340 + index * 31}" class="subtitle">${escape(line)}</text>`,
    )
    .join('');
  const heroY = titleLines.length > 1 ? 444 : 414;
  const heroSize = heroAmount.length > 16 ? 59 : heroAmount.length > 12 ? 67 : 78;
  const totalSize = totalAmount.length > 16 ? 31 : 35;
  const totalY = rows.length > 5 ? 1050 : 1020;
  const firstNameSize = firstName.length > 12 ? 41 : 47;
  const heroLabel =
    hasProfit && hasCapital
      ? 'CAPITAL & PROFIT PAID'
      : hasProfit
        ? 'PROFIT SHARE PAID'
        : 'CAPITAL RETURNED';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif;font-variant-numeric:tabular-nums}.overline{font-size:17px;letter-spacing:3.5px;font-weight:600;fill:${muted}}.strong{fill:${dark};font-weight:600}.muted{fill:${muted}}.row{font-size:19px}.subtitle{font-size:23px;fill:#50665a}.small{font-size:15px;fill:${muted}}</style>
    <rect width="1080" height="1350" fill="#ffffff"/>
    <rect x="130" y="70" width="820" height="1150" fill="${cream}" stroke="${rule}" stroke-width="2"/>
    <image href="${logo}" x="192" y="120" width="50" height="58"/>
    <text x="250" y="164" font-size="38" font-weight="600" fill="${dark}">Playtives</text>
    <line x1="192" y1="196" x2="888" y2="196" stroke="${rule}" stroke-width="1.5"/>
    <text x="192" y="234" class="overline">${hasCapital ? 'CO-FUNDING RECEIPT' : 'PROFIT PAYOUT RECEIPT'}</text>
    <text x="192" y="300" font-size="${firstNameSize}" font-weight="700" fill="${dark}"${firstName.length > 12 ? ' textLength="660" lengthAdjust="spacingAndGlyphs"' : ''}>Well done, ${escape(firstName)}.</text>
    ${title}
    <text x="192" y="${heroY}" class="overline">${heroLabel}</text>
    <text x="192" y="${heroY + 105}" font-size="${heroSize}" font-weight="700" letter-spacing="-2" fill="${dark}"${heroAmount.length > 13 ? ' textLength="500" lengthAdjust="spacingAndGlyphs"' : ''}>${escape(heroAmount)}</text>
    <text x="192" y="${heroY + 143}" class="subtitle">${escape(rate || 'Credited to your wallet')}</text>
    <g transform="rotate(-8 795 470)"><rect x="704" y="409" width="196" height="87" rx="8" fill="${cream}" stroke="${gold}" stroke-width="4"/><text x="802" y="452" text-anchor="middle" font-size="30" font-weight="800" letter-spacing="2.5" fill="${gold}">PAID</text><text x="802" y="480" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="1.6" fill="${gold}">${escape(date(receipt.paidAt).toUpperCase())}</text></g>
    <line x1="192" y1="596" x2="888" y2="596" stroke="${rule}" stroke-width="2" stroke-dasharray="5 5"/>
    <circle cx="200" cy="630" r="8" fill="${dark}"/><line x1="214" y1="630" x2="872" y2="630" stroke="${dark}" stroke-width="2"/><circle cx="880" cy="630" r="8" fill="${gold}"/>
    <text x="192" y="665" class="overline" style="font-size:15px;letter-spacing:3px">CYCLE STARTED</text><text x="888" y="665" text-anchor="end" class="overline" style="font-size:15px;letter-spacing:3px">${hasCapital ? 'CYCLE ENDED' : 'CAPITAL MATURES'}</text>
    <text x="192" y="695" font-size="26" font-weight="650" fill="${dark}">${escape(date(receipt.cycleStartedAt))}</text><text x="888" y="695" text-anchor="end" font-size="26" font-weight="650" fill="${dark}">${escape(date(hasCapital ? receipt.cycleEndedAt : (receipt.maturityAt ?? receipt.cycleEndedAt)))}</text>
    <line x1="192" y1="720" x2="888" y2="720" stroke="${rule}" stroke-width="2" stroke-dasharray="5 5"/>
    ${rowMarkup}
    <rect x="192" y="${totalY}" width="696" height="82" rx="3" fill="${dark}"/><text x="216" y="${totalY + 50}" font-size="16" letter-spacing="1.5" fill="${cream}">${hasCapital ? 'TOTAL TO YOUR WALLET' : 'PROFIT TO YOUR WALLET'}</text><text x="864" y="${totalY + 52}" text-anchor="end" font-size="${totalSize}" font-weight="700" fill="#e6bf4b"${totalAmount.length > 16 ? ' textLength="325" lengthAdjust="spacingAndGlyphs"' : ''}>${escape(totalAmount)}</text>
    ${note ? `<text x="192" y="${totalY + 119}" class="small">${escape(note)}</text>` : ''}
    <text x="130" y="1305" font-size="22" fill="${dark}">Co-own. Grow. Be Wealthy Together.</text><text x="950" y="1305" text-anchor="end" font-size="20" fill="${muted}">playtives.com</text>
  </svg>`;
}

function money(minor: number, cents = false): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(minor / 100);
}

function date(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function wrap(value: string, max: number, limit: number): string[] {
  const lines: string[] = [];
  for (const word of value.split(/\s+/)) {
    const last = lines.at(-1);
    if (!last || last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = `${last} ${word}`;
  }
  if (lines.length > limit) lines[limit - 1] += '…';
  return lines.slice(0, limit);
}

function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

async function fetchDataUrl(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load receipt branding');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read receipt branding'));
    reader.readAsDataURL(blob);
  });
}
