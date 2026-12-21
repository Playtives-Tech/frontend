import type { PayoutReceipt } from './services/payout-receipt-service';

const dark = '#193b2c';
const gold = '#c69b17';
const muted = '#687c70';
const cream = '#faf8f2';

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

function payoutReceiptSvg(receipt: PayoutReceipt, logo: string, font: string): string {
  const hasProfit = receipt.profitPaidMinorUnits > 0;
  const hasCapital = receipt.capitalReturnedMinorUnits > 0;
  const firstName = receipt.memberName.trim().split(/\s+/)[0] || 'member';
  const hero = hasProfit ? receipt.profitPaidMinorUnits : receipt.capitalReturnedMinorUnits;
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
  const titleLines = wrap(receipt.opportunityTitle, 44, 2);
  const rowMarkup = rows
    .map(([label, value], index) => {
      const y = 751 + index * 40;
      return `<text x="192" y="${y}" class="row muted">${escape(label)}</text><line x1="${Math.min(700, 192 + label.length * 14)}" y1="${y - 6}" x2="710" y2="${y - 6}" stroke="#b7c0b8" stroke-width="1" stroke-dasharray="2 3"/><text x="888" y="${y}" text-anchor="end" class="row strong">${escape(value)}</text>`;
    })
    .join('');
  const rate =
    receipt.ratePercent == null
      ? ''
      : `${Number(receipt.ratePercent.toFixed(2))}% on ${money(receipt.capitalWorkingMinorUnits || receipt.amountCoFundedMinorUnits, true)} ${hasCapital ? 'co-funded' : 'still working'}`;
  const note = hasCapital
    ? 'Figures reflect verified credits for this opportunity.'
    : 'Your capital stays invested until maturity. Figures reflect this opportunity only.';
  const title = titleLines
    .map(
      (line, index) =>
        `<text x="192" y="${340 + index * 34}" class="subtitle">${escape(line)}</text>`,
    )
    .join('');
  const heroY = titleLines.length > 1 ? 452 : 420;
  const heroSize = money(hero).length > 10 ? 72 : money(hero).length > 8 ? 84 : 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif}.overline{font-size:20px;letter-spacing:6px;font-weight:650;fill:${muted}}.strong{fill:${dark};font-weight:750}.muted{fill:${muted}}.row{font-size:21px}.subtitle{font-size:27px;fill:#50665a}.small{font-size:17px;fill:${muted}}</style>
    <rect width="1080" height="1350" fill="${dark}"/>
    <rect x="130" y="70" width="820" height="1150" fill="${cream}"/>
    <path d="${Array.from({ length: 41 }, (_, i) => `${i === 0 ? 'M' : 'L'}${130 + i * 20} ${i % 2 ? 1220 : 1205}`).join(' ')} L950 1200 L130 1200Z" fill="${cream}"/>
    <image href="${logo}" x="192" y="120" width="50" height="58"/>
    <text x="250" y="165" font-size="44" font-weight="650" fill="${dark}">Playtives</text>
    <rect x="${hasCapital ? 622 : 565}" y="125" width="323" height="48" rx="24" fill="#e1ede4" stroke="#c8dbc9" stroke-width="2"/>
    <circle cx="${hasCapital ? 646 : 589}" cy="149" r="6" fill="#468b65"/>
    <text x="${hasCapital ? 668 : 611}" y="156" font-size="17" font-weight="750" letter-spacing="3" fill="${dark}">${hasCapital ? 'PAID TO WALLET' : 'PROFIT PAID TO WALLET'}</text>
    <text x="192" y="225" class="overline">${hasCapital ? 'CO-FUNDING RECEIPT' : 'PROFIT PAYOUT RECEIPT'}</text>
    <text x="192" y="300" font-size="57" font-weight="800" fill="${dark}">Well done, ${escape(firstName)}.</text>
    ${title}
    <text x="192" y="${heroY}" class="overline">${hasProfit ? 'PROFIT SHARE PAID' : 'CAPITAL RETURNED'}</text>
    <text x="192" y="${heroY + 105}" font-size="${heroSize}" font-weight="850" letter-spacing="-5" fill="${dark}">${escape(money(hero))}</text>
    <text x="192" y="${heroY + 145}" class="subtitle">${escape(rate || 'Credited to your wallet')}</text>
    <g transform="rotate(-8 795 470)"><rect x="700" y="405" width="202" height="91" rx="9" fill="none" stroke="${gold}" stroke-width="5"/><text x="801" y="449" text-anchor="middle" font-size="32" font-weight="850" letter-spacing="3" fill="${gold}">PAID</text><text x="801" y="480" text-anchor="middle" font-size="16" font-weight="750" letter-spacing="2" fill="${gold}">${escape(date(receipt.paidAt).toUpperCase())}</text></g>
    <line x1="192" y1="596" x2="888" y2="596" stroke="#c9c7bd" stroke-width="2" stroke-dasharray="6 5"/>
    <circle cx="200" cy="630" r="8" fill="${dark}"/><line x1="214" y1="630" x2="872" y2="630" stroke="${dark}" stroke-width="2"/><circle cx="880" cy="630" r="8" fill="${gold}"/>
    <text x="192" y="665" class="overline" style="font-size:15px;letter-spacing:3px">CYCLE STARTED</text><text x="888" y="665" text-anchor="end" class="overline" style="font-size:15px;letter-spacing:3px">${hasCapital ? 'CYCLE ENDED' : 'CAPITAL MATURES'}</text>
    <text x="192" y="695" font-size="26" font-weight="650" fill="${dark}">${escape(date(receipt.cycleStartedAt))}</text><text x="888" y="695" text-anchor="end" font-size="26" font-weight="650" fill="${dark}">${escape(date(hasCapital ? receipt.cycleEndedAt : (receipt.maturityAt ?? receipt.cycleEndedAt)))}</text>
    <line x1="192" y1="720" x2="888" y2="720" stroke="#c9c7bd" stroke-width="2" stroke-dasharray="6 5"/>
    ${rowMarkup}
    <rect x="192" y="1012" width="696" height="90" fill="${dark}"/><text x="218" y="1068" font-size="21" letter-spacing="3" fill="${cream}">${hasCapital ? 'TOTAL TO YOUR WALLET' : 'PROFIT TO YOUR WALLET'}</text><text x="863" y="1074" text-anchor="end" font-size="43" font-weight="800" fill="#e6bf4b">${escape(money(receipt.totalPaidMinorUnits))}</text>
    <text x="192" y="1140" class="small">${escape(note)}</text>
    <text x="130" y="1305" font-size="22" fill="#e6bf4b">Co-own. Grow. Be Wealthy Together.</text><text x="950" y="1305" text-anchor="end" font-size="20" fill="#c7d8cd">playtives.com</text>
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
