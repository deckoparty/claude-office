import MarkdownIt from 'markdown-it';

function parser(chat: boolean) {
  const md = new MarkdownIt({ html: false, breaks: chat, linkify: true });
  md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
  md.validateLink = url => /^https?:\/\//i.test(url);
  // 답변이나 문서를 읽기만 해도 외부 이미지 요청이 나가지 않게 한다.
  md.renderer.rules.image = (tokens, i) => md.utils.escapeHtml(tokens[i].content || '이미지');
  if (chat) {
    const fence = md.renderer.rules.fence!;
    md.renderer.rules.fence = (tokens, i, options, env, renderer) => {
      const lang = md.utils.escapeHtml(tokens[i].info.trim().split(/\s+/)[0] || '코드');
      return '<div class="snippet"><div class="snippet-head"><span>' + lang +
        '</span><button type="button" data-copy>코드 복사</button></div>' +
        fence(tokens, i, options, env, renderer) + '</div>';
    };
  } else {
    md.renderer.rules.link_open = (tokens, i, options, _, renderer) => {
      tokens[i].attrSet('target', '_blank');
      tokens[i].attrSet('rel', 'noreferrer');
      return renderer.renderToken(tokens, i, options);
    };
  }
  return md;
}

const documentMd = parser(false);
const chatMd = parser(true);
export const markdownToHtml = (src: string) => documentMd.render(src);
export const chatToHtml = (src: string) => chatMd.render(src);

export const DOC_CSS = `body{font:15px/1.75 "Pretendard Variable",Pretendard,"Malgun Gothic",system-ui,sans-serif;color:#141413;background:#faf9f5;max-width:760px;margin:0 auto;padding:32px 28px 64px}
h1,h2,h3,h4{font-family:"Source Serif 4","Noto Serif KR",Georgia,serif;font-weight:500;line-height:1.35;margin:1.6em 0 .5em}h1{font-size:28px;margin-top:0}h2{font-size:22px}h3{font-size:18px}
p{margin:.7em 0}ul,ol{padding-left:1.4em}li{margin:.25em 0}code{font:13px Consolas,monospace;background:#f0eee6;padding:1px 5px;border-radius:4px}
pre{background:#f0eee6;padding:12px 14px;border-radius:6px;overflow:auto}pre code{background:none;padding:0}
table{border-collapse:collapse;margin:1em 0;width:100%}th,td{border:1px solid #e0ddd0;padding:6px 10px;text-align:left}th{background:#f0eee6}
blockquote{margin:1em 0;padding:.1em 1em;border-left:3px solid #d97757;color:#5e5d59}a{color:#c6613f}`;

/** srcdoc 안에서는 localStorage 접근이 막히므로, 앱이 깨지지 않게 메모리 저장소로 대신한다. */
const STORAGE_SHIM = `<script>(function(){try{window.localStorage.getItem('x')}catch(e){var m={};var s={getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}};try{Object.defineProperty(window,'localStorage',{value:s});Object.defineProperty(window,'sessionStorage',{value:s})}catch(e2){}}})()</script>`;

function resolve(dir: string, rel: string): string | null {
  if (/^(https?:|data:|\/|[a-zA-Z]:)/.test(rel)) return null;
  const parts = dir ? dir.split('/') : [];
  for (const seg of rel.split('?')[0].split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(seg);
  }
  return parts.join('/');
}

/** HTML 결과물을 한 장으로 합친다: 같은 폴더의 CSS · JS 를 인라인하고 저장소 대용품을 넣는다. */
export async function buildHtmlPreview(html: string, path: string, read: (p: string) => Promise<string>): Promise<string> {
  const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  const assets = new Map<string, string>();
  const want = [...html.matchAll(/<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi), ...html.matchAll(/<script[^>]+src=["']([^"']+\.js)["'][^>]*>\s*<\/script>/gi)];
  await Promise.all(want.map(async (m) => {
    const p = resolve(dir, m[1]);
    if (p) assets.set(m[0], await read(p).catch(() => ''));
  }));
  let out = html;
  for (const [tag, body] of assets) {
    if (!body) continue;
    out = out.replace(tag, () => (/^<link/i.test(tag) ? `<style>${body}</style>` : `<script>${body.replace(/<\/script/gi, '<\\/script')}</script>`));
  }
  return /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (h) => h + STORAGE_SHIM) : STORAGE_SHIM + out;
}
