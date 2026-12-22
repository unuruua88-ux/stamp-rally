// 「酔いの宵」公式サイトの参加店一覧を確認し、登録済みの一覧（yoinoyoi-baseline.txt）と違えば
// GitHub の issue で知らせる。GitHub Actions から毎日実行（.github/workflows/check-shop-list.yml）。
import { readFileSync } from 'node:fs';

const URL_ = 'https://yoinoyoi.com/shop/';
const LABEL = 'shop-list-update';
const decode = (s) => s.replace(/&#0*38;/g, '&').replace(/&amp;/g, '&').replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

const html = await (await fetch(URL_, { headers: { 'User-Agent': 'stamp-rally-shop-list-check' } })).text();
const names = [...html.matchAll(/<span class="shop_num_wrap">\d+<\/span>([\s\S]*?)<\/h5>/g)].map((m) => decode(m[1]));
if (names.length === 0) throw new Error('店舗一覧を読み取れませんでした（ページの構成が変わった可能性があります）');

const baseline = readFileSync(new URL('./yoinoyoi-baseline.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
const now = new Set(names);
const before = new Set(baseline);
const added = names.filter((n) => !before.has(n));
const removed = baseline.filter((n) => !now.has(n));
console.log(`公式サイト: ${names.length}店舗 / 登録済み: ${baseline.length}店舗 / 追加 ${added.length} / 削除 ${removed.length}`);
if (!added.length && !removed.length) process.exit(0);

const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
if (!GITHUB_TOKEN) { console.log({ added, removed }); process.exit(0); }
const api = (path, init = {}) => fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, {
  ...init, headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
}).then((r) => r.json());

const open = await api(`/issues?state=open&labels=${LABEL}`);
if (Array.isArray(open) && open.length) { console.log('既に通知済み:', open[0].html_url); process.exit(0); }

const list = (xs) => xs.length ? xs.map((n) => `- ${n}`).join('\n') : '（なし）';
const body = [
  `「酔いの宵」公式サイトの参加店一覧が変わりました: ${URL_}`,
  '', `公式サイト: **${names.length}店舗**（登録済み: ${baseline.length}店舗）`,
  '', `### 追加 (${added.length})`, list(added),
  '', `### 公式サイトから消えた店舗 (${removed.length})`, list(removed),
  '', '店舗データを取り込み直し、`scripts/yoinoyoi-baseline.txt` を更新したらこの issue を閉じてください。',
].join('\n');
const issue = await api('/issues', { method: 'POST', body: JSON.stringify({ title: `参加店一覧が更新されました（${names.length}店舗）`, body, labels: [LABEL] }) });
console.log('issue:', issue.html_url ?? issue);
