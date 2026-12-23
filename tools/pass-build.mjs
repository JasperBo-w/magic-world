// The playable art study has its own output and never clears the game directory.
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {copyFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
const outDir=resolve(root,'dist-pass');
await build({
  root:resolve(root,'src/pass'),configFile:false,publicDir:false,base:'./',
  build:{outDir,emptyOutDir:true,target:'es2022',assetsInlineLimit:0,
    chunkSizeWarningLimit:1500,license:{fileName:'THIRD-PARTY-NOTICES.md'}},
});
for(const file of ['people/nocturne.glb','people/solar.glb','staff/vesper.glb','LICENSES/CC0-1.0.txt']){
  const dest=resolve(outDir,file);
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(resolve(root,'public',file),dest);
}
copyFileSync(resolve(root,'src/pass/CREDITS.md'),resolve(outDir,'CREDITS.md'));
copyFileSync(resolve(root,'LICENSE'),resolve(outDir,'LICENSE.txt'));
