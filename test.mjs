import { generate, SLOTS } from './src/generator.js';
import data from './src/data.json' with {type:'json'};
const sum=(ids)=>{const o={};for(const i of ids)for(const[k,n]of Object.entries(data.sets.find(s=>s.id===i).content))o[k]=(o[k]??0)+n;return o};
const all=[[['starter'],[]],[['starter_lite'],[]],[['starter'],['Cannon']],[['starter'],['SwitchLeft']],[['starter','action_looping','action_hammer'],['Loop','Hammer']],[['starter','action_spiral'],['ScrewMedium']],[['starter','ext_lifter','ext_tunnel'],['LiftSmall','StraightTunnel']],[['pro_starter_giant','ext_trax','ext_buildings'],[]],[['power_starter_launch'],[]],[['starter_race'],[]]];
const cases=process.argv[2]?[all[+process.argv[2]]]:all;let bad=0;
for(const[ids,w]of cases){const stock=sum(ids);for(const size of[10,20,35]){let ok=0,ts=[],rs=[],wy=[],t=0;for(let s=1;s<=(+process.argv[4]||3);s++){const a=performance.now();const r=generate({stock,wishes:w,size,seed:s*77,ms:+(process.argv[3]??2500)});t+=performance.now()-a;if(r.courses){ok++;const c=r.courses[0];ts.push(c.scene.tiles.length);rs.push(c.scene.rails.length);wy.push(c.marbles.length+'/'+r.courses.length);
 for(const c of r.courses){for(const[p,n]of Object.entries(c.parts))if(n>(stock[p]??0)){bad++;console.log('ZU VIEL',p,n,stock[p])}
  const cells=new Set(c.scene.tiles.map(t=>t.cell+''));if(cells.size!==c.scene.tiles.length){bad++;console.log('DOPPELT')}
  for(const k of w)if(!c.scene.tiles.some(t=>t.kind===k)){bad++;console.log('WUNSCH FEHLT')}
  for(const x of c.scene.tiles){const p=c.scene.layers[x.holder]?.cell;if(!p||!SLOTS.some(s=>p[0]+s[0]===x.cell[0]&&p[1]+s[1]===x.cell[1])){bad++;console.log('STEIN NEBEN DER PLATTE')}}
  if(c.scene.tiles.some(t=>t.kind==='GoalRail'&&t.level>0)){bad++;console.log('ZIELSCHIENE ZU HOCH')}
  for(const m of c.marbles){const l=m.run.steps.at(-1);if(!['GoalBasin','GoalRail','FinishArena'].includes(c.scene.tiles[l.tile].kind)){bad++;console.log('KEIN ZIEL')}
   for(let i=1;i<m.run.steps.length;i++){const a=c.scene.tiles[m.run.steps[i-1].tile],b=c.scene.tiles[m.run.steps[i].tile];const d=[b.cell[0]-a.cell[0],b.cell[1]-a.cell[1]];const n=(Math.abs(d[0])+Math.abs(d[1])+Math.abs(d[0]+d[1]))/2;if(n>1&&!c.scene.rails.some(r=>r.ends[0].cell+''===a.cell+''&&r.ends[1].cell+''===b.cell+'')){bad++;console.log('SCHIENE FEHLT')}}}}
}else ok+=0}
console.log(ids.join('+'),w.join(),size,'ok',ok+'/3','Teile',ts,'Schienen',rs,'Kugeln/Bahnen',wy,Math.round(t/3)+'ms')}}
console.log('Fehler:',bad);

if(bad)process.exit(1);
