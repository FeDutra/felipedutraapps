type SourcePreview = {baseURL:string;accessKey?:string;file:string;files:readonly {name:string}[]};
/** Resolve only catalogued assets inside the same source object, never external URLs. */
export function rewriteStudioSourceAssets(content:string,source:SourcePreview):string{
 const link=(value:string)=>{
  if(!value||/^(?:[a-z]+:|\/\/|#)/i.test(value))return value;
  let local:URL,name:string;
  try{local=new URL(value,'https://studio-source.invalid/'+source.file);name=decodeURIComponent(local.pathname).replace(/^\/+/, '');}catch{return value;}
  if(!source.files.some(file=>file.name===name))return value;
  if(source.accessKey)local.searchParams.set('access',source.accessKey);
  return source.baseURL+name.split('/').map(encodeURIComponent).join('/')+local.search+local.hash;
 };
 return content.replace(/(src|href|poster)=(["'])([^"']+)\2/gi,(_match,attr,quote,value)=>attr+'='+quote+link(value)+quote)
  .replace(/url\(\s*(["']?)([^)'"\s]+)\1\s*\)/gi,(_match,_quote,value)=>'url("'+link(value)+'")');
}
