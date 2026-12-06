import { solveTsp } from './tsp-bnb'
self.onmessage=(e:MessageEvent<Parameters<typeof solveTsp>>)=>{try{self.postMessage({result:solveTsp(...e.data)})}catch(error){self.postMessage({error:error instanceof Error?error.message:'Search failed.'})}}
