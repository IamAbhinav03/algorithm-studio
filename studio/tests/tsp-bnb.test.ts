import {describe,it,expect} from 'vitest'
import {solveTsp} from '../src/tsp-bnb'
function oracle(m:number[][]){let best=Infinity;function f(path:number[],cost:number){if(path.length===m.length){best=Math.min(best,cost+m[path.at(-1)!][0]);return}for(let i=1;i<m.length;i++)if(!path.includes(i))f([...path,i],cost+m[path.at(-1)!][i])}f([0],0);return best}
describe('TSP branch and bound',()=>{it('finds known tour including return',()=>{const m=[[0,10,15,20],[10,0,35,25],[15,35,0,30],[20,25,30,0]];const r=solveTsp(m);expect(r.bestCost).toBe(80);expect(r.bestTour[0]).toBe(0);expect(r.bestTour.at(-1)).toBe(0);expect(r.complete).toBe(true)})
 it('matches exhaustive permutations with zero and tied edges',()=>{for(let seed=0;seed<30;seed++){const m=Array.from({length:5},()=>Array(5).fill(0));for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)m[i][j]=m[j][i]=(seed+i*7+j*3)%6;expect(solveTsp(m).bestCost).toBe(oracle(m))}})
 it('reports a limited run and rejects asymmetry',()=>{expect(solveTsp([[0,1],[1,0]],{nodeBudget:1}).complete).toBe(false);expect(()=>solveTsp([[0,1],[2,0]])).toThrow()})
 it('keeps search decisions independent of display mode',()=>{const m=[[0,2,4],[2,0,1],[4,1,0]];const a=solveTsp(m,{mode:'detailed',nodeBudget:3}),b=solveTsp(m,{mode:'summary',nodeBudget:3});expect([a.bestCost,a.visited,a.pruned,a.stopReason]).toEqual([b.bestCost,b.visited,b.pruned,b.stopReason])})})
