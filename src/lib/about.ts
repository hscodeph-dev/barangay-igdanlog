import {createClient} from '@supabase/supabase-js';
export type Info={section_key:string;heading:string;body:string;image_path:string|null};
export type Official={id:string;full_name:string;position:string;group_name:string;photo_path:string|null;term_start:string|null;term_end:string|null;public_contact:string|null};
export type Committee={id:string;name:string;description:string};
export type Assignment={official_id:string;committee_id:string};
export type Facility={id:string;name:string;description:string;image_path:string|null};
export type Achievement={id:string;title:string;description:string;achieved_on:string|null};
export type Statistic={id:string;metric_key:string;metric_label:string;metric_value:number;as_of_date:string;source_label:string};
export type AboutData={available:boolean;info:Info[];officials:Official[];committees:Committee[];assignments:Assignment[];facilities:Facility[];achievements:Achievement[];statistics:Statistic[]};
const empty:AboutData={available:false,info:[],officials:[],committees:[],assignments:[],facilities:[],achievements:[],statistics:[]};
export async function getAboutData():Promise<AboutData>{const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;if(!url||!key)return empty;try{const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const [a,b,c,d,e,f,g]=await Promise.all([
 db.from('barangay_information').select('section_key,heading,body,image_path').eq('publication_status','published'),
 db.from('officials').select('id,full_name,position,group_name,photo_path,term_start,term_end,public_contact').eq('publication_status','published').order('display_order'),
 db.from('committees').select('id,name,description').eq('publication_status','published'),
 db.from('official_committees').select('official_id,committee_id'),
 db.from('facilities').select('id,name,description,image_path').eq('publication_status','published').order('display_order'),
 db.from('achievements').select('id,title,description,achieved_on').eq('publication_status','published').order('display_order'),
 db.from('population_statistics').select('id,metric_key,metric_label,metric_value,as_of_date,source_label').eq('publication_status','published').order('as_of_date',{ascending:false})]);
 if([a,b,c,d,e,f,g].some(r=>r.error))return empty;
 return {available:true,info:a.data||[],officials:b.data||[],committees:c.data||[],assignments:d.data||[],facilities:e.data||[],achievements:f.data||[],statistics:g.data||[]};
 }catch{return empty}}
