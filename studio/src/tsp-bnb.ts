export type TspDecision={path:number[];cost:number;bound:number;incumbent:number|null;reason:'expand'|'bound'|'tour'}
export function solveTsp(matrix:number[][],options:{mode?:'detailed'|'summary';nodeBudget?:number}={}){
 const n=matrix.length;if(n<2||n>9||matrix.some((row,i)=>row.length!==n||row.some((x,j)=>!Number.isFinite(x)||x<0||x!==matrix[j]?.[i]||(i===j&&x!==0))))throw new Error('Enter a complete symmetric matrix of 2–9 cities, nonnegative finite costs and zero diagonal.')
 let bestCost=Infinity,bestTour:number[]=[],visited=0,pruned=0,total=0,stopped=false;const decisions:TspDecision[]=[];const budget=Math.max(0,Math.floor(options.nodeBudget??5000))
 function record(path:number[],cost:number,bound:number,reason:TspDecision['reason']){total++;if(decisions.length<(options.mode==='summary'?100:2000))decisions.push({path:[...path],cost,bound,incumbent:Number.isFinite(bestCost)?bestCost:null,reason})}
 // Every remaining leg joins distinct cities, and costs at least the global cheapest edge.
 let cheapest=Infinity;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)cheapest=Math.min(cheapest,matrix[i][j])
 function visit(path:number[],cost:number){if(stopped)return;if(visited>=budget){stopped=true;return}visited++;const lower=cost+(n-path.length+1)*cheapest;if(lower>=bestCost){pruned++;record(path,cost,lower,'bound');return}if(path.length===n){const tourCost=cost+matrix[path[n-1]][0];if(tourCost<bestCost){bestCost=tourCost;bestTour=[...path,0]}record(path,tourCost,tourCost,'tour');return}record(path,cost,lower,'expand');for(let city=1;city<n;city++)if(!path.includes(city)){visit([...path,city],cost+matrix[path[path.length-1]][city]);if(stopped)break}}
 visit([0],0);return {bestCost:Number.isFinite(bestCost)?bestCost:null,bestTour,visited,pruned,complete:!stopped,stopReason:stopped?'node-budget':'exhausted',decisions,collapsed:total-decisions.length}
}
