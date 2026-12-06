import { describe, it, expect } from 'vitest'
import { calculate } from '../src/fractional-trace'
const items=[{name:'A',weight:10,value:60},{name:'B',weight:20,value:100},{name:'C',weight:30,value:120}]
describe('fractional knapsack',()=>{
 it('takes whole items then a fraction',()=>{const r=calculate(items,50); expect(r.total).toBe(240); expect(r.picks.map(x=>x.fraction)).toEqual([1,1,2/3]); expect(r.picks.at(-1)?.remaining).toBe(0)})
 it('handles exhaustion and stable ties',()=>{const r=calculate([{name:'first',weight:2,value:4},{name:'second',weight:3,value:6},{name:'zero',weight:1,value:0}],0);expect(r.total).toBe(0);expect(r.picks.map(x=>x.item.name)).toEqual(['first','second','zero'])})
 it('rejects invalid weights',()=>expect(()=>calculate([{name:'x',weight:0,value:3}],2)).toThrow())
})
