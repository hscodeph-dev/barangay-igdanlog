import {createClient} from '@supabase/supabase-js';
export type GalleryCategory={id:string;name:string;slug:string};
export type GalleryPhoto={id:string;title:string;caption:string;image_path:string;alt_text:string;taken_on:string|null;album_id:string|null;category_id:string|null};
export type GalleryVideo={id:string;title:string;description:string;platform:'youtube'|'facebook';video_url:string;thumbnail_path:string|null;category_id:string|null;featured:boolean;published_on:string|null};
export type GalleryAlbum={id:string;title:string;slug:string;description:string;cover_path:string|null;category_id:string|null};
export type GalleryData={available:boolean;categories:GalleryCategory[];photos:GalleryPhoto[];videos:GalleryVideo[];albums:GalleryAlbum[]};
const empty:GalleryData={available:false,categories:[],photos:[],videos:[],albums:[]};
export async function getGalleryData():Promise<GalleryData>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return empty;
 try{
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const [categories,albums,photos,videos]=await Promise.all([
   db.from('gallery_categories').select('id,name,slug').order('display_order'),
   db.from('gallery_albums').select('id,title,slug,description,cover_path,category_id').eq('publication_status','published').order('display_order').limit(300),
   db.from('gallery_photos').select('id,title,caption,image_path,alt_text,taken_on,album_id,category_id').eq('publication_status','published').order('display_order').limit(500),
   db.from('gallery_videos').select('id,title,description,platform,video_url,thumbnail_path,category_id,featured,published_on').eq('publication_status','published').order('display_order').limit(300)
  ]);
  if([categories,albums,photos,videos].some(r=>r.error))return empty;
  return {available:true,categories:categories.data||[],albums:albums.data||[],photos:photos.data||[],videos:videos.data||[]};
 }catch{return empty}
}
export function galleryImage(path:string|null){return path&&/^\/(?:images|media\/public-(?:images|documents))\/[a-z0-9_./-]+\.(png|jpg|jpeg|webp)$/i.test(path)&&!path.includes('..')?path:null}
// Strictly allow supported YouTube IDs and known Facebook watch/reel/video URLs.
// Never accept arbitrary HTML or use untrusted URLs as iframe sources.
export function videoEmbed(platform:string,url:string):string|null{
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  const host=u.hostname.toLowerCase();
  if(platform==='youtube'){
   let id:string|null=null;
   if(host==='youtu.be'&&/^\/[a-zA-Z0-9_-]{11}\/?$/.test(u.pathname))id=u.pathname.split('/')[1];
   if(host==='www.youtube.com'||host==='youtube.com'||host==='m.youtube.com'){
    if(u.pathname==='/watch')id=u.searchParams.get('v');
    else if(/^\/(shorts|embed)\/[a-zA-Z0-9_-]{11}\/?$/.test(u.pathname))id=u.pathname.split('/')[2];
   }
   return id&&/^[a-zA-Z0-9_-]{11}$/.test(id)?`https://www.youtube-nocookie.com/embed/${id}`:null;
  }
  if(platform==='facebook'&&['www.facebook.com','facebook.com','m.facebook.com','web.facebook.com','fb.watch'].includes(host)){
   if(host==='fb.watch')return null; // Short links need trusted server-side resolution; not done here.
   if(!(/\/(videos|reel|watch)\/?/.test(u.pathname)))return null;
   return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false`;
  }
  return null;
 }catch{return null}
}
