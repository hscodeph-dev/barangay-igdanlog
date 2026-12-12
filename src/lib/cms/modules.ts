export type CmsModule={key:string;title:string;table:string;scope:'barangay'|'sk'|'global';fields:readonly string[];required:readonly string[]};
export const modules:readonly CmsModule[]=[
 {key:'announcements',title:'Announcements',table:'announcements',scope:'barangay',fields:['slug','title','excerpt','body','image_path','attachment_path','is_pinned','is_featured','publish_at'],required:['slug','title']},
 {key:'news',title:'News & Updates',table:'news',scope:'barangay',fields:['slug','title','excerpt','body','image_path','is_featured','publish_at'],required:['slug','title']},
 {key:'events',title:'Events',table:'events',scope:'barangay',fields:['slug','title','summary','description','image_path','starts_at','ends_at','location','kind','sport','age_eligibility','registration_info','status_label'],required:['slug','title','starts_at']},
 {key:'services',title:'Services',table:'services',scope:'barangay',fields:['slug','title','summary','description','icon_key','eligibility','fee_information','processing_time','office_hours'],required:['slug','title']},
 {key:'projects',title:'Projects',table:'projects',scope:'barangay',fields:['slug','title','summary','description','image_path','location','start_date','target_completion_date','status','progress_percent','funding_details','featured'],required:['slug','title']},
 {key:'programs',title:'Community Programs',table:'programs',scope:'barangay',fields:['slug','title','summary','description','image_path'],required:['slug','title']},
 {key:'gallery_photos',title:'Gallery Photos',table:'gallery_photos',scope:'barangay',fields:['title','caption','image_path','alt_text','taken_on'],required:['title','image_path']},
 {key:'gallery_videos',title:'Gallery Videos',table:'gallery_videos',scope:'barangay',fields:['title','description','platform','video_url','thumbnail_path','featured','published_on'],required:['title','platform','video_url']},
 {key:'faqs',title:'FAQs',table:'faqs',scope:'barangay',fields:['question','answer','display_order'],required:['question','answer']},
 {key:'emergency_contacts',title:'Emergency Contacts',table:'emergency_contacts',scope:'barangay',fields:['name','phone','description','icon_key','display_order'],required:['name','phone']},
 {key:'sk_content',title:'SK Corner',table:'sk_content',scope:'sk',fields:['kind','slug','title','summary','body','image_path','location','event_at','status_label','progress_percent','category','featured'],required:['kind','slug','title']},
 {key:'homepage_sections',title:'Homepage Sections',table:'homepage_sections',scope:'global',fields:['section_key','title','body','image_path','enabled','display_order'],required:['section_key']},
 {key:'barangay_information',title:'Barangay Information',table:'barangay_information',scope:'barangay',fields:['section_key','heading','body','image_path'],required:['section_key']},
 {key:'officials',title:'Barangay & SK Officials',table:'officials',scope:'global',fields:['full_name','position','group_name','photo_path','term_start','term_end','public_contact','display_order'],required:['full_name','position','group_name']},
 {key:'facilities',title:'Community Facilities',table:'facilities',scope:'barangay',fields:['name','description','image_path','display_order'],required:['name']},
 {key:'achievements',title:'Achievements',table:'achievements',scope:'barangay',fields:['title','description','achieved_on','display_order'],required:['title']}
];
export const getModule=(key:string)=>modules.find(m=>m.key===key);
export const statuses=['draft','pending_review','approved','published','rejected','archived'] as const;
