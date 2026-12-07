// 將寬頻手孔 CSV（手孔編號, POINT_X, POINT_Y；TWD97／121°分帶）轉成 data/manholes.json。
// 用法：node scripts/build-manholes.mjs <來源.csv> [輸出.json]
// 不輸出局名；座標不合理或缺漏的列略過並列出，不猜測修正。
import {readFileSync, writeFileSync} from 'node:fs';
import {ll} from '../coordinates.mjs';

const [, , source, target = new URL('../data/manholes.json', import.meta.url).pathname] = process.argv;
if (!source) {
  console.error('請指定來源 CSV 檔。');
  process.exit(1);
}

const lines = readFileSync(source, 'utf8').split(/\r?\n/).filter(Boolean);
const header = lines.shift().split(',');
if (header[0] !== '手孔編號' || header[1] !== 'POINT_X' || header[2] !== 'POINT_Y') {
  console.error('欄位須為：手孔編號, POINT_X, POINT_Y');
  process.exit(1);
}

const rows = [];
const skipped = [];
lines.forEach((line, i) => {
  const [rawId = '', rawX = '', rawY = ''] = line.split(',');
  const id = rawId.trim();
  const x = Number(rawX.trim());
  const y = Number(rawY.trim());
  const line_no = i + 2;
  if (!rawX.trim() || !rawY.trim() || !Number.isFinite(x) || !Number.isFinite(y)) {
    skipped.push({line: line_no, reason: '座標缺漏或非數字'});
    return;
  }
  const [lon, lat] = ll(x, y);
  // 臺灣本島與離島的粗略範圍；超出者多半是輸入錯誤。
  if (lon < 119 || lon > 123 || lat < 21 || lat > 26.5) {
    skipped.push({line: line_no, reason: `座標超出臺灣範圍 (${lon.toFixed(4)}, ${lat.toFixed(4)})`});
    return;
  }
  rows.push([id, Number(x.toFixed(4)), Number(y.toFixed(4))]);
});

writeFileSync(target, JSON.stringify({fields: ['id', 'x', 'y'], crs: 'TWD97 / TM2 (EPSG:3826)', rows}) + '\n');
console.log(`輸出 ${rows.length} 筆至 ${target}`);
if (skipped.length) {
  console.log(`略過 ${skipped.length} 筆：`);
  for (const s of skipped) console.log(`  第 ${s.line} 行：${s.reason}`);
}
