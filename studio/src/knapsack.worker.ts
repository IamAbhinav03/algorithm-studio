import { calculate, type Item } from './knapsack-trace'
self.onmessage = (event: MessageEvent<{items:Item[]; capacity:number}>) => { const {items,capacity}=event.data; self.postMessage(calculate(items,capacity)) }
