import {start} from './env.mjs';
for(const N of [500,1000,2000]){const e=start({dpr:1}),{g}=e;g.board.clear();let n=0;outer:for(let k=0;k<62;k++){const z=-36+k*1.16;for(let i=0;i<44;i++){if(n>=N)break outer;const d=k%2?-1:1;g.board.doms.push({x:d*(-23.6+i*1.1),z,yaw:d>0?0:Math.PI,col:100+n%48,s:k+1,o:i,conn:null});n++}}
 g.board.fixStart();g.changed();e.run(.5);g.go();for(const d of g.sim.doms)if(d.src.o===0)g.sim.push(d,d.nx,d.nz,1.5);
 let mx=0,tot=0,c=0,mxs=0;const R=g.view.render;const t9=performance.now();
 for(let i=0;i<180;i++){const a=performance.now();g.sim.update(1/60);const b=performance.now();g.view.syncRun(1/60);const s=performance.now();mx=Math.max(mx,s-a);tot+=s-a;c++;mxs=Math.max(mxs,g.sim.act.length);g.sim.events.length=0}
 const q=performance.now();R.call(g.view,1/60);e.gl.finish();
 const t0=performance.now();g.rebuild();const rb=performance.now()-t0;const t1=performance.now();g.save();
 console.log(N,'doms',g.sim.doms.length,'同時に動く最大',mxs,'計算ms平均',(tot/c).toFixed(2),'最大',mx.toFixed(2),'rebuild',rb.toFixed(1),'save',(performance.now()-t1).toFixed(1),'draw',JSON.stringify(g.view.r.info.render),'fallen',g.sim.fallen)}
