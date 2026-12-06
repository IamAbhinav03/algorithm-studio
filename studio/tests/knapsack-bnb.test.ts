import {describe,it,expect} from 'vitest'
import {solveKnapsack} from '../src/knapsack-bnb'
import type {Item} from '../src/knapsack-trace'
function oracle(items:Item[],capacity:number){let best=0;for(let mask=0;mask<1<<items.length;mask++){let weight=0,value=0;items.forEach((x,i)=>{if(mask>>i&1){weight+=x.weight;value+=x.value}});if(weight<=capacity)best=Math.max(best,value)}return best}
describe('best-first knapsack',()=>{it('finds the known packing',()=>{const r=solveKnapsack([{name:'A',weight:2,value:3},{name:'B',weight:3,value:4},{name:'C',weight:4,value:5}],5);expect(r.bestValue).toBe(7);expect(r.selected).toEqual([0,1]);expect(r.complete).toBe(true)})
 it('matches subset enumeration',()=>{for(let seed=0;seed<100;seed++){const items=Array.from({length:6},(_,i)=>({name:String(i),weight:1+(seed+i*7)%8,value:(seed*3+i*5)%15}));for(let c=0;c<=12;c++)expect(solveKnapsack(items,c).bestValue).toBe(oracle(items,c))}})
 it('keeps the same search in summary mode and reports limits',()=>{const x=[{name:'A',weight:2,value:5},{name:'B',weight:3,value:6},{name:'C',weight:4,value:7}];const a=solveKnapsack(x,5,{mode:'detailed',nodeBudget:1}),b=solveKnapsack(x,5,{mode:'summary',nodeBudget:1});expect([a.bestValue,a.visited,a.pruned,a.stopReason]).toEqual([b.bestValue,b.visited,b.pruned,b.stopReason]);expect(a.complete).toBe(false)})
 it('rejects invalid items',()=>{expect(()=>solveKnapsack([{name:'A',weight:0,value:1}],3)).toThrow()})})
