import {describe,it,expect} from 'vitest';
import {allowsB2Upload,validB2Parts} from '../../supabase/functions/_shared/b2-rules';
const origin='https://oitijjo-play.lovable.app';
const rule={allowedOrigins:[origin],allowedOperations:['s3_put'],allowedHeaders:['*'],exposeHeaders:['ETag']};
describe('B2 server upload rules',()=>{
 it('requires the selected site, PUT and exposed ETag',()=>{expect(allowsB2Upload([rule],origin)).toBe(true);expect(allowsB2Upload([rule],'https://other.example')).toBe(false);expect(allowsB2Upload([{...rule,exposeHeaders:[]}],origin)).toBe(false);expect(allowsB2Upload([{...rule,allowedOperations:['s3_get']}],origin)).toBe(false);});
 it('requires every provider part in order with its exact size',()=>{const parts=[{partNumber:1,size:64,etag:'a'},{partNumber:2,size:36,etag:'b'}];expect(validB2Parts(parts,100,64)).toBe(true);expect(validB2Parts(parts.slice(0,1),100,64)).toBe(false);expect(validB2Parts([{...parts[0],size:63},{...parts[1],size:37}],100,64)).toBe(false);expect(validB2Parts([...parts].reverse(),100,64)).toBe(false);});
});