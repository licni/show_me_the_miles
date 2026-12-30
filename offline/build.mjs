// One command for maintainers. CAD users only need the ZIP.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
const cwd=join(import.meta.dirname,'GG_Milestone_Offline');
const run=name=>execFileSync(process.execPath,['source/'+name+'.mjs'],{cwd,stdio:'inherit',env:{...process.env,GG_CELL:'500',GG_TEST_LIMIT:''}});
run('build-package');
run('build-data');
const tiles=join(cwd,'data');
mkdirSync(tiles,{recursive:true});
for(const name of readdirSync(tiles))if(/^t\d+_\d+\.ggd$/.test(name))unlinkSync(join(tiles,name));
run('build-tiles');
run('test-cad');
run('test-engine');
execFileSync(process.platform==='win32'?'python':'python3',['../package.py'],{cwd,stdio:'inherit'});
