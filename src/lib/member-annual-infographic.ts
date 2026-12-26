import type { MemberAnnualReport } from './services/member-annual-report-service';
import { formatNaira } from '@/components/ownership/formatters';

const colors = {
  dark: '#173b2c',
  green: '#23775b',
  gold: '#d5a61f',
  muted: '#64776c',
  pale: '#edf5ef',
};
const amount = (minor: number) => formatNaira(minor / 100);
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
    dataUrl('/playtives-logo-light.png'),
    dataUrl('/Geist-latin.woff2'),
  ]);
  const svg = memberAnnualInfographicSvg(report, logo, font);
  return renderPng(svg);
}

export async function createParticipationRankCard(report: MemberAnnualReport, memberName?: string): Promise<Blob> {
  const [logo, font, waitingMark] = await Promise.all([
    dataUrl('/playtives-logo-light.png'),
    dataUrl('/Geist-latin.woff2'),
    report.participationScore.total === 0 ? dataUrl('/participation-rank-waiting-mark.png') : Promise.resolve(''),
  ]);
  return renderPng(participationRankCardSvg(report, logo, font, memberName, waitingMark), 900, 1600);
}

async function renderPng(svg: string, width = 1080, height = 1350): Promise<Blob> {
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not render infographic'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare infographic');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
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

export function participationRankCardSvg(report: MemberAnnualReport, logo: string, font: string, memberName?: string, waitingMark?: string): string {
  const score = report.participationScore;
  if (score.total === 0) {
    const name = memberName?.trim().split(/\s+/)[0]?.slice(0, 28);
    const greeting = name ? `Hi, ${name}.` : 'Your journey starts here.';
    const milestones = ['You are here', 'Pioneer', 'Pathfinder', 'Trailblazer', 'Champion']
      .map((label, index) => {
        const x = 130 + index * 160;
        return `<circle cx="${x}" cy="955" r="${index === 0 ? 10 : 7}" fill="${index === 0 ? '#e5c34f' : '#183b2d'}" stroke="${index === 0 ? '#e5c34f' : '#c5dccd'}" stroke-width="3"/><text x="${x}" y="995" text-anchor="middle" fill="${index === 0 ? '#ffffff' : '#bad0c0'}" font-size="${index === 0 ? 17 : 16}" font-weight="${index === 0 ? 700 : 500}">${label}</text>`;
      }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600" viewBox="0 0 900 1600">
    <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif}</style>
    <defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#6aa382" opacity=".17"/></pattern><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="dot-fade"><rect width="900" height="460" fill="url(#fade)"/></mask></defs>
    <rect width="900" height="1600" fill="#183b2d"/>
    <rect width="900" height="460" fill="url(#dots)" mask="url(#dot-fade)"/>
    <image href="${logo}" x="275" y="125" width="350" height="83"/>
    <text x="450" y="435" text-anchor="middle" fill="#d9bb62" font-size="19" font-weight="700" letter-spacing="4">MY ${report.year} PLAYTIVES WEALTH RANK</text>
    <defs><clipPath id="waiting-mark-clip"><rect x="302" y="455" width="296" height="285"/></clipPath></defs>
    <image href="${waitingMark ?? ''}" x="302" y="440" width="296" height="310" clip-path="url(#waiting-mark-clip)"/>
    <text x="450" y="820" text-anchor="middle" fill="#ffffff" font-size="58" font-weight="750">Your rank is waiting</text>
    <text x="450" y="900" text-anchor="middle" fill="#e3eee5" font-size="23" font-weight="650" letter-spacing="3">SCORE 0/100  ·  NEXT RANK: PIONEER</text>
    <line x1="130" y1="955" x2="770" y2="955" stroke="#c5dccd" stroke-width="2" stroke-dasharray="4 5"/>${milestones}
    <text x="450" y="1115" text-anchor="middle" fill="#ffffff" font-size="36" font-weight="650">${escape(greeting)}</text>
    <text x="450" y="1180" text-anchor="middle" fill="#e1ebe2" font-size="25">Your first step is yours to take.</text>
    <text x="450" y="1220" text-anchor="middle" fill="#e1ebe2" font-size="25">Explore opportunities at your own pace.</text>
    <text x="450" y="1490" text-anchor="middle" fill="#e5c34f" font-size="24">Co-fund. Co-own. Be Wealthy Together.</text>
    <text x="450" y="1530" text-anchor="middle" fill="#b8d0bf" font-size="19">playtives.com</text>
    </svg>`;
  }
  const rankIndex = ['Pioneer', 'Pathfinder', 'Trailblazer', 'Champion'].indexOf(score.rank);
  const rankColor = score.level === 'A' || score.level === 'B' ? '#e5c34f' : score.level === 'C' ? '#a8d3b6' : '#f8f7ef';
  const name = memberName?.trim().split(/\s+/)[0]?.slice(0, 28);
  const greeting = name ? `Well done, ${name}.` : 'Well done.';
  const categories = score.categories;
  const participation = [
    categories.coFunding.achieved > 0 ? `co-funded ${categories.coFunding.achieved} ${categories.coFunding.achieved === 1 ? 'opportunity' : 'opportunities'}` : null,
    categories.coOwnership.achieved > 0 ? 'co-owned an asset' : null,
    categories.collectiveMembership.achieved > 0 ? 'joined the Wealth Collective' : null,
  ].filter(Boolean).join(', ');
  const encouragement: Record<string, string> = {
    Pioneer: 'You took the first step. Every step from here builds on it.',
    Pathfinder: 'You took action and started finding what fits you. Each step opens another path.',
    Trailblazer: 'You kept taking part and are building real momentum.',
    Champion: 'You showed up consistently and are leading the way.',
    'Not yet active': 'Your journey starts when you are ready. Explore at your own pace.',
  };
  const story = `${participation ? `This year, you ${participation}. ` : ''}${encouragement[score.rank] ?? score.message}`;
  const wrap = (value: string, max = 44) => {
    const lines: string[] = [];
    let current = '';
    for (const word of value.split(' ')) {
      if (`${current} ${word}`.trim().length > max && current) { lines.push(current); current = word; }
      else current = `${current} ${word}`.trim();
    }
    if (current) lines.push(current);
    return lines.map((line, index) => `<tspan x="450" dy="${index ? 39 : 0}">${escape(line)}</tspan>`).join('');
  };
  const markers = ['Pioneer', 'Pathfinder', 'Trailblazer', 'Champion'].map((label, index) => {
    const x = 211 + index * 159;
    const active = rankIndex === index;
    return `<circle cx="${x}" cy="974" r="${active ? 11 : 7}" fill="${active ? '#e5c34f' : '#e7f0e9'}" ${active ? 'stroke="#a77d10" stroke-width="4"' : ''}/><text x="${x}" y="1004" text-anchor="middle" fill="${active ? '#ffffff' : '#a9bcaf'}" font-size="16" font-weight="${active ? 700 : 500}">${label}</text>`;
  }).join('');
  const confetti = Array.from({ length: 24 }, (_, index) => {
    const x = 165 + ((index * 113) % 580);
    const y = 230 + ((index * 73) % 150);
    const fill = index % 3 === 0 ? '#e5c34f' : index % 3 === 1 ? '#4d9a74' : '#a8d3b6';
    return `<rect x="${x}" y="${y}" width="${index % 4 === 0 ? 10 : 6}" height="${index % 4 === 0 ? 22 : 11}" rx="2" transform="rotate(${(index * 31) % 95 - 45} ${x} ${y})" fill="${fill}" opacity=".8"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600" viewBox="0 0 900 1600">
  <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif}</style>
  <defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#6aa382" opacity=".16"/></pattern><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="dot-fade"><rect width="900" height="480" fill="url(#fade)"/></mask></defs>
  <rect width="900" height="1600" fill="#183b2d"/>
  <rect width="900" height="480" fill="url(#dots)" mask="url(#dot-fade)"/>
  <image href="${logo}" x="275" y="125" width="350" height="83"/>
  ${score.level === 'A' ? confetti : ''}
  <text x="450" y="435" text-anchor="middle" fill="#d9bb62" font-size="19" font-weight="700" letter-spacing="4">MY ${report.year} PLAYTIVES WEALTH RANK</text>
  <text x="450" y="749" text-anchor="middle" fill="${rankColor}" font-size="300" font-weight="800">${escape(score.level ?? '—')}</text>
  <text x="450" y="842" text-anchor="middle" fill="#fff" font-size="76" font-weight="750">${escape(score.rank)}</text>
  <text x="450" y="924" text-anchor="middle" fill="#e3eee5" font-size="25" font-weight="650" letter-spacing="4">SCORE ${score.total}/100</text>
  <line x1="211" y1="974" x2="688" y2="974" stroke="#d8e8dd" stroke-width="2"/>${markers}
  <text x="450" y="1120" text-anchor="middle" fill="#fff" font-size="34" font-weight="650">${escape(greeting)}</text>
  <text x="450" y="1190" text-anchor="middle" fill="#e1ebe2" font-size="26">${wrap(story)}</text>
  <text x="450" y="1490" text-anchor="middle" fill="#e5c34f" font-size="24">Co-fund. Co-own. Be Wealthy Together.</text>
  <text x="450" y="1530" text-anchor="middle" fill="#b8d0bf" font-size="19">playtives.com</text>
  ${score.evidenceStatus === 'ESTIMATED_HISTORICAL_ELIGIBILITY' ? '<text x="450" y="1560" text-anchor="middle" fill="#97b4a1" font-size="14">Score estimated from available records</text>' : ''}
  </svg>`;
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
      const height = value > 0 ? Math.max(12, Math.round((value / max) * 132)) : 4;
      const x = 125 + index * 70;
      return `<rect x="${x}" y="${981 - height}" width="34" height="${height}" rx="7" fill="${value === max && value > 0 ? colors.gold : value > 0 ? colors.green : '#c6d8cb'}"/><text x="${x + 17}" y="1008" text-anchor="middle" class="month">${['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][index]}</text>`;
    })
    .join('');
  const fitAmount = (value: string, width: number) =>
    value.length > 12 ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : '';
  const stat = (x: number, label: string, value: number) =>
    `<text x="${x}" y="503" class="eyebrow">${escape(label)}</text><text x="${x}" y="564" class="stat"${fitAmount(amount(value), 260)}>${escape(amount(value))}</text>`;
  const split = (x: number, label: string, value: number, count: number) =>
    `<rect x="${x}" y="648" width="390" height="152" rx="22" fill="#f4f8f4"/><text x="${x + 25}" y="690" class="split-label">${label}</text><text x="${x + 25}" y="746" class="split-value"${fitAmount(amount(value), 330)}>${escape(amount(value))}</text><text x="${x + 25}" y="777" class="split-sub">${count} joined this year</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <style>@font-face{font-family:Geist;src:url('${font}') format('woff2')}text{font-family:Geist,Arial,sans-serif;font-variant-numeric:tabular-nums}.eyebrow{font-size:17px;font-weight:750;letter-spacing:2px;fill:#415e4c}.stat{font-size:45px;font-weight:800;letter-spacing:-1.5px;fill:${colors.dark}}.split-label{font-size:23px;font-weight:750;fill:#146748}.split-value{font-size:41px;font-weight:800;fill:${colors.dark}}.split-sub{font-size:18px;font-weight:600;fill:#455f50}.month{font-size:17px;font-weight:650;fill:#415e4c}</style>
  <rect width="1080" height="1350" fill="#ffffff"/>
  <rect x="0" y="0" width="1080" height="392" fill="${colors.dark}"/>
  <circle cx="972" cy="90" r="230" fill="#26543f" opacity=".55"/><circle cx="102" cy="366" r="165" fill="#28674b" opacity=".35"/>
  <image href="${logo}" x="82" y="77" width="230" height="55"/>
  <text x="82" y="204" fill="#e1f0e4" font-size="19" font-weight="750" letter-spacing="3">${report.year} · YOUR YEAR IN MONEY</text>
  <text x="82" y="274" fill="#ffffff" font-size="61" font-weight="720">A year of building.</text>
  <text x="82" y="322" fill="#e5f1e8" font-size="26" font-weight="550">Your Playtives journey, at a glance.</text>
  <rect x="680" y="178" width="318" height="151" rx="22" fill="#ffffff" opacity=".12"/>
  <text x="708" y="224" fill="#e5f1e8" font-size="17" font-weight="750" letter-spacing="1.5">PARTICIPATION SCORE</text>
  <text x="708" y="288" fill="#ffffff" font-size="55" font-weight="750">${report.participationScore.total}<tspan font-size="27" fill="#dcebe0"> / 100</tspan></text>
  <text x="709" y="316" fill="#ffffff" font-size="18">${escape(report.participationScore.rank)}</text>
  <rect x="80" y="426" width="920" height="166" rx="24" fill="#ffffff" stroke="#dce9df" stroke-width="2"/>
  ${stat(110, 'ADDED TO WALLET', added)}${stat(425, 'OPPORTUNITIES', joined)}${stat(747, 'RETURNS', returns)}
  <text x="82" y="631" font-size="25" font-weight="680" fill="${colors.dark}">How you joined opportunities</text>
  ${split(82, 'Co-own', coOwn?.committedMinorUnits ?? 0, coOwn?.commitmentCount ?? 0)}
  ${split(508, 'Co-fund', coFund?.committedMinorUnits ?? 0, coFund?.commitmentCount ?? 0)}
  <text x="82" y="865" font-size="25" font-weight="680" fill="${colors.dark}">Your opportunity activity</text>
  <text x="82" y="895" font-size="18" font-weight="600" fill="#415e4c">Amount joined each month</text>
  <line x1="110" y1="981" x2="970" y2="981" stroke="#dce9df" stroke-width="2"/>
  ${bars}
  <rect x="80" y="1060" width="920" height="128" rx="20" fill="${colors.pale}"/>
  <text x="108" y="1106" font-size="19" font-weight="750" fill="#146748">CAPITAL RETURNED</text>
  <text x="108" y="1158" font-size="42" font-weight="800" fill="${colors.dark}">${escape(amount(sum(report, ['principalReturned'])))}</text>
  <line x1="80" y1="1240" x2="1000" y2="1240" stroke="#dce9df"/>
  <text x="82" y="1279" font-size="17" font-weight="550" fill="#415e4c">Recorded activity · NGN · Africa/Lagos</text><text x="999" y="1279" text-anchor="end" font-size="18" font-weight="700" fill="#146748">playtives.com</text>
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
