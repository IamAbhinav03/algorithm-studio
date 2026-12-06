import type { Item } from './knapsack-trace'
export type KnapsackDecision = {path:string;level:number;weight:number;value:number;bound:number;incumbent:number;reason:'expand'|'overweight'|'bound'|'incumbent';selected:number[]}
type Node={path:string;level:number;weight:number;value:number;bound:number;selected:number[];order:number}
export function solveKnapsack(items:Item[],capacity:number,options:{mode?:'detailed'|'summary';nodeBudget?:number;frontierLimit?:number}={}) {
 if(!Number.isInteger(capacity)||capacity<0||capacity>12||items.length>12||items.some(x=>!Number.isInteger(x.weight)||x.weight<1||x.weight>12||!Number.isInteger(x.value)||x.value<0||x.value>99))throw new Error('Use up to 12 items, weights 1–12, values 0–99 and capacity 0–12.')
 const sorted=items.map((x,index)=>({...x,index})).sort((a,b)=>b.value*a.weight-a.value*b.weight||a.index-b.index)
 function bound(level:number,weight:number,value:number){let left=capacity-weight,total=value;for(let i=level;i<sorted.length&&left>0;i++){const x=sorted[i];if(x.weight<=left){left-=x.weight;total+=x.value}else{total+=Math.ceil(left*x.value/x.weight);break}}return total}
 const heap:Node[]=[];const before=(a:Node,b:Node)=>a.bound>b.bound||(a.bound===b.bound&&a.order<b.order)
 function push(n:Node){heap.push(n);let i=heap.length-1;while(i){const p=(i-1)>>1;if(before(heap[p],heap[i]))break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}}
 function pop(){const n=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;let i=0;for(;;){let j=i,l=2*i+1,r=l+1;if(l<heap.length&&before(heap[l],heap[j]))j=l;if(r<heap.length&&before(heap[r],heap[j]))j=r;if(j===i)break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}}return n}
 let bestValue=0,selected:number[]=[],visited=0,pruned=0,order=0,totalDecisions=0;const decisions:KnapsackDecision[]=[]
 const record=(n:Node,reason:KnapsackDecision['reason'])=>{totalDecisions++;if(decisions.length<(options.mode==='summary'?100:2000))decisions.push({...n,incumbent:bestValue,reason})}
 push({path:'',level:0,weight:0,value:0,bound:bound(0,0,0),selected:[],order:order++})
 let stopReason:'exhausted'|'node-budget'|'frontier-limit'='exhausted';const budget=Math.max(0,Math.floor(options.nodeBudget??5000)),limit=Math.max(1,Math.floor(options.frontierLimit??5000))
 while(heap.length){if(visited>=budget){stopReason='node-budget';break}const n=pop();visited++;if(n.bound<=bestValue){pruned++;record(n,'bound');continue}if(n.level===sorted.length)continue;record(n,'expand');const item=sorted[n.level];for(const take of [true,false]){const c:Node={path:n.path+(take?'I':'E'),level:n.level+1,weight:n.weight+(take?item.weight:0),value:n.value+(take?item.value:0),selected:take?[...n.selected,item.index]:[...n.selected],bound:0,order:order++};if(c.weight>capacity){pruned++;record(c,'overweight');continue}c.bound=bound(c.level,c.weight,c.value);if(c.value>bestValue){bestValue=c.value;selected=[...c.selected];record(c,'incumbent')}if(c.bound<=bestValue){pruned++;record(c,'bound');continue}if(heap.length>=limit){stopReason='frontier-limit';break}push(c)}if(stopReason==='frontier-limit')break}
 return {bestValue,selected:selected.sort((a,b)=>a-b),complete:stopReason==='exhausted',stopReason,visited,pruned,decisions,frontier:heap.length,collapsed:totalDecisions-decisions.length}
}
