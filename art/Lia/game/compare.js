// Bundled in the original viewer's module scope. Keep the camera and lighting
// fixed while swapping models. The high-detail scene is decoded on demand.
const models=new Map(), loader=new GLTFLoader();
const status=document.querySelector('output');
let request=0;
async function choose(id){
  const ticket=++request;
  if(!models.has(id)){
    const bytes=Uint8Array.from(atob(document.getElementById(id).textContent),c=>c.charCodeAt(0));
    models.set(id,loader.parseAsync(bytes.buffer,'').then(g=>{
      let triangles=0,parts=0;
      g.scene.traverse(o=>{
        if(!o.isMesh)return;
        const name=o.material.name,kind=/hands/.test(name)?7:/Skin|Neck/.test(name)?1:/Chestnut|Fringe|Chignon|silk/.test(name)?2:/gold/.test(name)?3:/Linen|Wool|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
        o.userData.handPart=/hands|bishop/.test(name);
        triangles+=o.geometry.index.count/3;parts++;
        o.material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{kind:{value:kind},isolate},vertexColors:true,side:T.DoubleSide});
      });
      return {group:g.scene,triangles,parts};
    }));
  }
  const {group,triangles,parts}=await models.get(id);
  if(ticket!==request)return;
  if(model)pivot.remove(model);
  model=group;pivot.add(model);
  model.traverse(o=>{if(o.isMesh){o.visible=!hand||o.userData.handPart;o.material.wireframe=wire}});
  window.stats={id,triangles,parts};
  status.textContent=triangles.toLocaleString('en-US')+' 三角面　·　'+parts+' 个网格';
  document.querySelectorAll('[data-quality]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.quality===id));
  if(!window.ready){
    if(location.hash==='#hands')inspect(1);
    if(location.hash==='#face'){focus=1.563;zoom=5.65}
  }
  paint();window.ready=true;
}
scene.onAfterRender=()=>{window.stats.calls=r.info.render.calls};
document.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>choose(b.dataset.quality));
document.addEventListener('keydown',e=>{
  if(e.code==='KeyQ'&&!e.repeat&&window.ready)choose(window.stats.id==='light'?'original':'light');
});
window.choose=choose;
choose('light');
