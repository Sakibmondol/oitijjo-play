import {describe,it,expect,vi} from 'vitest';
vi.mock('@/lib/admin-auth',()=>({adminAuth:{}}));
import {b2FileError,chooseB2Bucket,type B2Bucket} from './b2-storage';
const bucket=(id:string,priority:number,extra:Partial<B2Bucket>={}):B2Bucket=>({id,priority,storage_name:id,bucket_name:id,bucket_id:id,region:'us-west-004',endpoint_url:'https://s3.us-west-004.backblazeb2.com',cdn_url:'',is_enabled:true,connection_status:'healthy',last_sync_at:null,capacity_bytes:null,warning_bytes:null,storage_usage:null,...extra});
describe('B2 upload and automatic selection rules',()=>{
 it('accepts a video larger than the R2 app limit without a 50/100 MB cap',()=>{expect(b2FileError({name:'movie.mp4',size:6*1024**3})).toBeNull();});
 it('rejects files above the provider 10 TB limit',()=>{expect(b2FileError({name:'movie.mp4',size:10_000_000_000_001})).not.toBeNull();});
 it('selects highest priority enabled healthy storage',()=>{expect(chooseB2Bucket([bucket('disabled',100,{is_enabled:false}),bucket('unhealthy',90,{connection_status:'unhealthy'}),bucket('low',1),bucket('high',2)],100)?.id).toBe('high');});
 it('does not bypass configured limits or unknown remaining capacity',()=>{expect(chooseB2Bucket([bucket('full',10,{capacity_bytes:100,storage_usage:{storage_bytes:95,file_count:1,warning_active:false}}),bucket('unknown',9,{capacity_bytes:100}),bucket('fits',1,{capacity_bytes:200,storage_usage:{storage_bytes:50,file_count:1,warning_active:false}})],100)?.id).toBe('fits');});
});