import type { MemberAnnualReport } from './services/member-annual-report-service';

const colors = {
  dark: '#173b2c',
  green: '#23775b',
  gold: '#d5a61f',
  muted: '#64776c',
  pale: '#edf5ef',
};
const amount = (minor: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(minor / 100);
const sum = (report: MemberAnnualReport, keys: string[]) =>
  report.metrics
    .filter((metric) => keys.includes(metric.key))
    .reduce((value, metric) => value + metric.amountMinorUnits, 0);
const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export async function createMemberAnnualInfographic(report: MemberAnnualReport): Promise<Blob> {
  const [logo, font] = await Promise.all([
    dataUrl('/playtives-logo-mark.png'),
    dataUrl('/Geist-latin.woff2'),
  ]);
  const svg = memberAnnualInfographicSvg(report, logo, font);
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not render infographic'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare infographic');
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not create infographic PNG'))),
        'image/png',
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function memberAnnualInfographicSvg(
  report: MemberAnnualReport,
  logo: string,
  font: string,
): string {
  const added = sum(report, ['transferDeposits', 'paystackDeposits', 'adminCredits']);
  const joined = sum(report, ['walletOwnerships', 'externalOwnerships']);
  const returns = sum(report, ['earningsPaid', 'earningsRolled', 'collectiveReturns']);
  const coOwn = report.opportunities.find((item) => item.structure === 'CO_OWNERSHIP');
  const coFund = report.opportunities.find((item) => item.structure === 'CO_FUNDING');
  const months = Array.from({ length: 12 }, (_, index) => {
    const code = String(index + 1).padStart(2, '0');
    const value = report.metrics
      .filter((item) => ['walletOwnerships', 'externalOwnerships'].includes(item.key))
      .flatMap((item) => item.months)
      .filter((item) => item.month === code)
      .reduce((sum, item) => sum + item.amountMinorUnits, 0);
    return value;
  });
  const max = Math.max(1, ...months);
  const bars = months
    .map((value, index) => {
      const height = value > 0 ? Math.max(8, Math.round((value / max) * 132)) : 3;
      const x = 125 + index * 70;
      return `<rect x="${x}" y="${981 - height}" width="34" height="${height}" rx="7" fill="${value === max && value > 0 ? colors.gold : value > 0 ? colors.green : '#d9e5dc'}"/><text x="${x + 17}" y="1008" text-anchor="middle" class="month">${['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][index]}</text>`;
    })
    .join('');
  const stat = (x: number, label: string, value: number) =>
    `<text x="${x}" y="503" class="eyebrow">${escape(label)}</text><text x="${x}" y="564" class="stat">${escape(amount(value))}</text>`;
  const split = (x: number, label: string, value: number, count: number) =>
    `<rect x="${x}" y="648" width="390" height="152" rx="22" fill="#f4f8f4"/><text x="${x + 25}" y="690" class="split-label">${label}</text><text x="${x + 25}" y="746" class="split-value">${escape(amount(value))}</text><text x="${x + 25}" y="777" class="split-sub">${count} joined this year</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif;font-variant-numeric:tabular-nums}.eyebrow{font-size:16px;font-weight:650;letter-spacing:2.3px;fill:${colors.muted}}.stat{font-size:44px;font-weight:750;letter-spacing:-1.5px;fill:${colors.dark}}.split-label{font-size:21px;font-weight:650;fill:${colors.green}}.split-value{font-size:39px;font-weight:720;fill:${colors.dark}}.split-sub{font-size:17px;fill:${colors.muted}}.month{font-size:15px;fill:${colors.muted}}</style>
  <rect width="1080" height="1350" fill="#ffffff"/>
  <rect x="0" y="0" width="1080" height="392" fill="${colors.dark}"/>
  <circle cx="972" cy="90" r="230" fill="#26543f" opacity=".55"/><circle cx="102" cy="366" r="165" fill="#28674b" opacity=".35"/>
  <image href="${logo}" x="82" y="77" width="48" height="56"/><text x="145" y="119" fill="#ffffff" font-size="35" font-weight="650">Playtives</text>
  <text x="82" y="204" fill="#c4dfcc" font-size="18" font-weight="650" letter-spacing="4">${report.year} · YOUR YEAR IN MONEY</text>
  <text x="82" y="274" fill="#ffffff" font-size="61" font-weight="720">A year of building.</text>
  <text x="82" y="322" fill="#dcebe0" font-size="25">Your Playtives journey, at a glance.</text>
  <rect x="80" y="426" width="920" height="166" rx="24" fill="#ffffff" stroke="#dce9df" stroke-width="2"/>
  ${stat(110, 'ADDED TO WALLET', added)}${stat(425, 'OPPORTUNITIES', joined)}${stat(747, 'RETURNS', returns)}
  <text x="82" y="631" font-size="25" font-weight="680" fill="${colors.dark}">How you joined opportunities</text>
  ${split(82, 'Co-own', coOwn?.committedMinorUnits ?? 0, coOwn?.commitmentCount ?? 0)}
  ${split(508, 'Co-fund', coFund?.committedMinorUnits ?? 0, coFund?.commitmentCount ?? 0)}
  <text x="82" y="865" font-size="25" font-weight="680" fill="${colors.dark}">Your opportunity activity</text>
  <text x="82" y="895" font-size="17" fill="${colors.muted}">Amount joined each month</text>
  <line x1="110" y1="981" x2="970" y2="981" stroke="#dce9df" stroke-width="2"/>
  ${bars}
  <rect x="80" y="1060" width="920" height="128" rx="20" fill="${colors.pale}"/>
  <text x="108" y="1106" font-size="18" font-weight="620" fill="${colors.green}">CAPITAL RETURNED</text>
  <text x="108" y="1158" font-size="39" font-weight="720" fill="${colors.dark}">${escape(amount(sum(report, ['principalReturned'])))}</text>
  <line x1="80" y1="1240" x2="1000" y2="1240" stroke="#dce9df"/>
  <text x="82" y="1279" font-size="16" fill="${colors.muted}">Recorded activity · NGN · Africa/Lagos</text><text x="999" y="1279" text-anchor="end" font-size="17" font-weight="600" fill="${colors.green}">playtives.com</text>
  </svg>`;
}

async function dataUrl(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load infographic assets');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read infographic assets'));
    reader.readAsDataURL(blob);
  });
}
