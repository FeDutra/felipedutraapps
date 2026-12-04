/** The native HTTP plugin cannot read WebView-owned blob/data URLs. */
export const useNativeAttachmentHttp = (url:string,native:boolean) =>
  native && /^https?:\/\//i.test(url);
