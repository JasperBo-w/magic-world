import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
let r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(360,360);r.setClearColor(0xede4d8);document.body.append(r.domElement);
let s=new T.Scene(),c=new T.OrthographicCamera(-.14,.14,.14,-.14,.01,3);c.position.z=1;
let d=new T.DirectionalLight(0xfff4de,2);d.position.set(1,3,2);s.add(new T.HemisphereLight(0xffffff,0xffded4,1.65),d);
let obj;window.load=async data=>{if(obj)s.remove(obj);obj=(await new GLTFLoader().parseAsync(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,'')).scene;obj.position.y=-.41;s.add(obj)};
window.spin=t=>{obj.rotation.y=t;r.render(s,c)};
