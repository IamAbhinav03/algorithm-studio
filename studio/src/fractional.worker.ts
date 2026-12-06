import { calculate, type Item } from './fractional-trace'
self.onmessage = (e: MessageEvent<{items:Item[];capacity:number}>) => { try { self.postMessage({data:calculate(e.data.items,e.data.capacity)}) } catch (error) { self.postMessage({error:(error as Error).message}) } }
