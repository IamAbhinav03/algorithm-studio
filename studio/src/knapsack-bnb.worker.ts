import { solveKnapsack } from './knapsack-bnb'
self.onmessage=(e:MessageEvent<Parameters<typeof solveKnapsack>>)=>{try{self.postMessage({result:solveKnapsack(...e.data)})}catch(error){self.postMessage({error:error instanceof Error?error.message:'Search failed.'})}}
