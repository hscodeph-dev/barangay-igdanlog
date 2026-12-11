export const publicNavigation = [
 {label:'Home',href:'/'},
 {label:'About',href:'/about',children:[{label:'Barangay Overview',href:'/about#overview'},{label:'Barangay History',href:'/about#history'},{label:'Mission, Vision & Core Values',href:'/about#mission'},{label:'Geographic Location',href:'/about#location'},{label:'Population & Demographics',href:'/about#population'},{label:'Barangay Officials',href:'/about#officials'},{label:'Community Facilities',href:'/about#facilities'},{label:'Achievements',href:'/about#achievements'}]},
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
