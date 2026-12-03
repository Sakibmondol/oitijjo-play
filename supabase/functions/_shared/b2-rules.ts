export function allowsB2Upload(rules:Array<Record<string,unknown>>,origin:string) {
  return Boolean(origin)&&rules.some(r=>Array.isArray(r.allowedOrigins)&&(r.allowedOrigins.includes(origin)||r.allowedOrigins.includes('*'))&&Array.isArray(r.allowedOperations)&&r.allowedOperations.includes('s3_put')&&Array.isArray(r.exposeHeaders)&&r.exposeHeaders.some((h:unknown)=>typeof h==='string'&&h.toLowerCase()==='etag')&&Array.isArray(r.allowedHeaders)&&r.allowedHeaders.some((h:unknown)=>h==='*'||h==='content-type'));
}
export function validB2Parts(parts:Array<{partNumber:number;size:number;etag:string}>,fileSize:number,chunkSize:number) {
  return parts.length===Math.ceil(fileSize/chunkSize)&&parts.every((p,i)=>p.partNumber===i+1&&Boolean(p.etag)&&p.size===Math.min(chunkSize,fileSize-i*chunkSize));
}