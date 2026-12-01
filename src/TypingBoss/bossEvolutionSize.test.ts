import {bossEvolutionSize,bossEvolutionImpactPoint} from './bossEvolutionSize';
declare const test:any,expect:any;
test('projectile targets follow the smaller body while adult targets stay fixed',()=>{
  const point={x:80,y:52};
  expect(bossEvolutionImpactPoint({id:'giantSandWyrm',formStage:2},point,true,562)).toEqual(point);
  const child=bossEvolutionImpactPoint({id:'giantSandWyrm',formStage:0},point,true,562);
  const juvenile=bossEvolutionImpactPoint({id:'giantSandWyrm',formStage:1},point,true,562);
  expect(child.y).toBeGreaterThan(juvenile.y);expect(juvenile.y).toBeGreaterThan(point.y);
});
test('child silhouettes stand slightly taller than 64px heroes at both breakpoints',()=>{
  for(const width of [300,420]){
    const value=bossEvolutionSize({id:'kraken',formStage:0});
    expect(width*114/256*(width===300?value.xs:value.md)).toBeCloseTo(72);
  }
  expect(400*112/256*bossEvolutionSize({id:'giantSandWyrm',formStage:0}).md).toBeCloseTo(72);
});
test('juveniles sit between child and adult heights while adults retain their size',()=>{
  for(const id of ['kraken','giantSandWyrm'] as const){
    expect(bossEvolutionSize({id,formStage:2}).md).toBe(1);
    for(const width of id==='kraken'?[300,420]:[400]){
      const scale=bossEvolutionSize({id,formStage:1});
      const juvenile=width*(id==='kraken'?120:118)/256*(width===300?scale.xs:scale.md);
      const adult=width*(id==='kraken'?163/384:111/256);
      expect(juvenile).toBeGreaterThan(72);expect(juvenile).toBeLessThan(adult);
    }
  }
  expect(bossEvolutionSize({id:'infernalDragon'}).md).toBe(1);
  expect(bossEvolutionSize({id:'emberWhelp'}).md).toBeLessThan(bossEvolutionSize({id:'cindermaw'}).md);
});
