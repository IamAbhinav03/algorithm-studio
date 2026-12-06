export type Step={i:number;j:number;k:number;left:number;right:number;multiply:number;candidate:number;best:number;split:number;improved:boolean}
export function calculate(dims:number[]) {
 if(dims.length<2||dims.length>9||dims.some(x=>!Number.isInteger(x)||x<1||x>1000)) throw new Error('Enter 2–9 positive whole dimensions, each between 1 and 1,000.')
 const n=dims.length-1, table=Array.from({length:n},()=>Array<number>(n).fill(0)), splits=Array.from({length:n},()=>Array<number>(n).fill(-1)), steps:Step[]=[]
 for(let len=2;len<=n;len++) for(let i=0;i+len<=n;i++){const j=i+len-1;let best=Infinity,split=i;for(let k=i;k<j;k++){const left=table[i][k],right=table[k+1][j],multiply=dims[i]*dims[k+1]*dims[j+1],candidate=left+right+multiply,improved=candidate<best;if(improved){best=candidate;split=k}steps.push({i,j,k,left,right,multiply,candidate,best,split,improved})}table[i][j]=best;splits[i][j]=split}
 function grouping(i:number,j:number):string{return i===j?`A${i+1}`:`(${grouping(i,splits[i][j])} ${grouping(splits[i][j]+1,j)})`}
 return {table,splits,steps,grouping:grouping(0,n-1),cost:table[0][n-1]}
}
