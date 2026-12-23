import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {copyFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

const root=fileURLToPath(new URL('..',import.meta.url));
const outDir=resolve(root,process.argv.includes('--stage')?'node_modules/.cache/plains-preview':'dist-plains');
// The foot solver, cloak and contact shadow need to sample a new slope.
// Keep the original pass entry and all of its assets independent of this preview.
await build({
  root:resolve(root,'src/plains'),configFile:false,publicDir:false,base:'./',
  plugins:[{name:'plains-footing',enforce:'pre',resolveId(id,importer){
    if(id==='./trail.js' && /\/pass\/(traveller|footing|mantle)\.js$/.test(importer?.replaceAll('\\','/')))
      return this.resolve('../plains/land.js',importer,{skipSelf:true});
  },buildEnd(error){
    if(error)return;
    // A second Windows path spelling would split the live foot position from
    // the sampler, which is only obvious on a bridge away from x = 0.
    const terrain=[...this.getModuleIds()].filter(id=>id.replaceAll('\\','/').endsWith('/plains/land.js'));
    if(terrain.length!==1)this.error('Expected one shared terrain module: '+terrain.join(', '));
  }}],
  build:{outDir,emptyOutDir:true,target:'es2022',assetsInlineLimit:0,
    chunkSizeWarningLimit:1500,license:{fileName:'THIRD-PARTY-NOTICES.md'}}
});
for(const file of ['people/nocturne.glb','people/solar.glb','staff/vesper.glb','LICENSES/CC0-1.0.txt']){
  const dest=resolve(outDir,file);
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(resolve(root,'public',file),dest);
}
copyFileSync(resolve(root,'src/pass/CREDITS.md'),resolve(outDir,'CREDITS.md'));
copyFileSync(resolve(root,'LICENSE'),resolve(outDir,'LICENSE.txt'));
