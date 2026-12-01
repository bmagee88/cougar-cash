import {TypingBossBoss} from './types';

// Match the drawn resting silhouette, rather than its transparent atlas cell.
// Heroes use a 64px actor in the shared battlefield; children stand about 72px.
export function bossEvolutionSize(boss:Pick<TypingBossBoss,'id'|'formStage'>){
  if(boss.id==='emberWhelp')return {xs:0.47,md:0.47,ground:'86%'};
  if(boss.id==='cindermaw')return {xs:0.78,md:0.78,ground:'86%'};
  if(boss.formStage!==0 && boss.formStage!==1)return {xs:1,md:1,ground:'93%'};
  if(boss.id==='giantSandWyrm'){
    const height=400*(boss.formStage===0?112:118)/256;
    const target=boss.formStage===0?72:(72+400*111/256)/2;
    return {xs:target/height,md:target/height,ground:'93%'};
  }
  if(boss.id==='kraken'){
    const scale=(width:number)=>{
      const height=width*(boss.formStage===0?114:120)/256;
      const target=boss.formStage===0?72:(72+width*163/384)/2;
      return target/height;
    };
    return {xs:scale(300),md:scale(420),ground:'93%'};
  }
  return {xs:1,md:1,ground:'93%'};
}

export function bossEvolutionImpactPoint(boss:Pick<TypingBossBoss,'id'|'formStage'>,point:{x:number;y:number},wide:boolean,battleHeight:number){
  const geometry=bossEvolutionSize(boss),scale=wide?geometry.md:geometry.xs;
  const width=boss.id==='giantSandWyrm'?400:boss.id==='kraken'?(wide?420:300):300;
  const anchor=boss.id==='kraken'?1:.5;
  return {x:point.x,y:point.y+(parseFloat(geometry.ground)/100-anchor)*width*(1-scale)/battleHeight*100};
}
