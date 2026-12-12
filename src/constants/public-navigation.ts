export const publicNavigation = [
 {label:'Home',href:'/'},
 {label:'About',href:'/about'},
 {label:'News & Announcements',href:'/news'}, {label:'Services',href:'/services'},
 {label:'Projects & Programs',href:'/projects'}, {label:'SK Corner',href:'/sk'},
 {label:'Events',href:'/events'}, {label:'Gallery',href:'/gallery'}, {label:'Contact',href:'/contact'}
] as const;
export const publicBrand = {
 name:'Barangay Igdanlog', location:'', seal:'',
 facebook:'', youtube:'', tiktok:'',
 phone:'', email:'', address:'', officeHours:'',
 emergency:[] as {name:string;phone:string}[]
};