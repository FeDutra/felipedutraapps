/** Presentation identity only; never changes the URL used to fetch an original. */
export function attachmentUrlIdentity(value?:string) {
  if(!value)return '';
  try {
    const url=new URL(value);
    if(url.hostname==='firebasestorage.googleapis.com')return `${url.origin}${decodeURIComponent(url.pathname)}`;
    return url.href;
  }catch{return value;}
}
export function imageAttachmentFromUrl(url?:string,name?:string) {
  if(!url)return null;
  try {
    const parsed=new URL(url);
    if(!['http:','https:','blob:'].includes(parsed.protocol))return null;
    const fileName=decodeURIComponent(parsed.pathname).split('/').at(-1)||'';
    if(!/\.(?:png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(fileName))return null;
    return {id:attachmentUrlIdentity(url),url,name:name||fileName,type:'image'};
  }catch{return null;}
}
