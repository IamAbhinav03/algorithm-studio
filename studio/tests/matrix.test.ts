import { describe, it, expect } from 'vitest'
import { calculate } from '../src/matrix-trace'
describe('matrix chain ordering',()=>{
 it('finds the worked example',()=>{const r=calculate([10,30,5,60]);expect(r.cost).toBe(4500);expect(r.grouping).toBe('((A1 A2) A3)');expect(r.steps.at(-1)?.candidate).toBe(4500)})
 it('keeps the first split on ties',()=>{const r=calculate([2,2,2,2]);expect(r.cost).toBe(16);expect(r.grouping).toBe('(A1 (A2 A3))')})
 it('handles one matrix and invalid dimensions',()=>{expect(calculate([3,4]).cost).toBe(0);expect(()=>calculate([1,0,2])).toThrow();expect(()=>calculate(Array(10).fill(1))).toThrow()})
})
