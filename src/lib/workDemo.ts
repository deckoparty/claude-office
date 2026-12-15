import type { ChatRequest } from './bridge';

// Vite dev-only walkthrough. Emit ordinary tool events and files, never a forced view.
type SampleFile = { text: string; modified: number };
export const sessions = new Map<string, Map<string, SampleFile>>();

const route = `type Stop = {
  name: string;
  minutes: number;
  district: string;
};

const stops: Stop[] = [
  { name: '세운상가', minutes: 15, district: '종로구' },
  { name: '청계천', minutes: 20, district: '중구' },
  { name: '을지로', minutes: 10, district: '중구' },
];

export function walkTime(points: Stop[]) {
  return points.reduce((sum, stop) => sum + stop.minutes, 0);
}

export const itinerary = {
  title: '도시의 선',
  course: stops.map(stop => stop.name).join(' → '),
  minutes: walkTime(stops),
};`;

const poster = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 454" width="960" height="454">
  <defs>
    <pattern id="grid" width="27" height="27" patternUnits="userSpaceOnUse"><path fill="#1e3a38" d="M0 0h19v20H0z"/></pattern>
    <pattern id="bars" width="13" height="24" patternUnits="userSpaceOnUse"><path d="M0 0v24" stroke="#0f292b" stroke-width="6"/></pattern>
  </defs>
  <rect width="960" height="454" fill="#c6d8d0"/>
  <circle cx="646" cy="170" r="118" fill="#ee6845"/>
  <path d="M0 236 206 151 305 184 395 145 720 269 864 173 960 212V454H0" fill="#829e92"/>
  <path d="M0 310 146 251 291 299 485 205 750 323 960 221V454H0" fill="#486e63"/>
  <g transform="translate(25 121) skewY(-10)">
    <path fill="#163334" d="M0 0h301l86 75v360H0z"/>
    <path fill="#e9dfbe" d="M0 0h301v335H0z"/><path fill="url(#grid)" d="M0 8h301v335H0z"/>
    <path fill="#e9dfbe" d="M-30 148h349v20H-30z"/>
  </g>
  <path fill="#ebdcb6" d="M748 93 789 62 960 131v323H748z"/>
  <path fill="#264345" d="M748 93 789 62v392h-41z"/>
  <path fill="url(#bars)" d="M789 77 960 146v308H789z"/>
  <path fill="#a2bcaf" d="M0 454 461 298h171l328 156z"/>
  <path fill="#f3e6c3" d="M0 258 457 300 156 454H0zM960 255 633 299 860 454h100z"/>
  <path fill="#162f31" d="M0 294 457 300 0 364zM960 294 633 299 960 358zM0 454v-66l457-88-301 154zM960 454v-70l-327-85 227 155z"/>
  <path d="M366 288H770v24H366z" fill="#183437"/><path d="M366 282H770v10H366z" fill="#f1deb4"/>
  <path fill="#d55735" d="M478 323h137l-88 5zM530 340h157l-94 9zM452 369h223l-128 7zM485 410h244l-125 10z"/>
</svg>`;

const page = `<!doctype html><html lang="ko"><head><link rel="stylesheet" href="walk.css"></head><body>
<header><strong>Seoul on Foot</strong><span>건축 산책 &nbsp; / &nbsp; 01</span></header>
<main><h1>도시의 선</h1><p>세운상가에서 을지로까지, 청계천을 따라 걷는 길.</p>
<img src="seoul.svg" alt="청계천 양쪽의 건물과 물에 비친 노을">
<footer><b>01 &nbsp; 세운상가</b><b>02 &nbsp; 청계천</b><b>03 &nbsp; 을지로</b><span>45분</span></footer></main>
</body></html>`;

const style = `body { margin:0; padding:3vw 5vw 2vw; background:#f8f3e9; color:#183332;
  font: 500 clamp(12px, 2vw, 16px)/1.55 system-ui,sans-serif; }
header,footer { display:flex; align-items:center; justify-content:space-between; }
header { border-bottom:1px solid; padding-bottom:1.5vw; }
strong { font: bold clamp(20px,3vw,32px) Georgia,serif; letter-spacing:-.05em; }
h1 { margin:3.3vw 0 1vw; font-size:clamp(36px,7.7vw,80px); line-height:1.15; letter-spacing:-.065em; }
p { margin:0 0 2.5vw; }
img { display:block; width:100%; height:clamp(40vw,51vh,70vw); object-fit:cover; }
footer { padding:1.7vw 0 0; font-size:clamp(11px,1.7vw,17px); }
footer span { color:#ab4127; font-weight:bold; }`;

export async function runDemo(req: ChatRequest, wait: (ms: number) => Promise<void>) {
  const files = new Map<string, SampleFile>();
  sessions.set(req.project, files);
  const write = (path: string, text: string) => {
    const tool = files.has(path) ? 'Edit' : 'Write';
    files.set(path, { text, modified: Math.floor(Date.now() / 1000) });
    req.onTool?.({ tool, detail: path, label: path + (tool === 'Edit' ? ' 수정' : ' 작성') });
  };
  req.onText?.('세운상가에서 출발해 청계천을 따라 을지로로 이어지는 길을 담을게요.');
  write('src/route.ts', route);
  await wait(1800);
  write('src/route.ts', route.replace('  minutes: walkTime(stops),', '  duration: walkTime(stops) + "분",'));
  await wait(2600);
  req.onText?.('**45분 코스**로 구성했어요. 건물 사이로 비치는 노을을 그려서 첫 화면에 넣을게요.');
  write('output/seoul.svg', poster);
  await wait(2600);
  write('output/walk.css', style.replace('#f8f3e9', '#fff'));
  write('output/index.html', page);
  await wait(2200);
  write('output/walk.css', style);
  await wait(1400);
  req.onText?.('첫 화면에 산책 경로와 예상 시간을 넣었어요. 좁은 화면에서도 그림과 글자 크기가 함께 바뀝니다.');
}
