import {calculate} from './matrix-trace'
self.onmessage=(e:MessageEvent<number[]>)=>{try{self.postMessage({data:calculate(e.data)})}catch(error){self.postMessage({error:(error as Error).message})}}
