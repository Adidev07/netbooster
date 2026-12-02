// Keep measurement time separate from request cleanup and presentation easing.
export function createThroughputWindow() {
  let startedAt=null,endedAt=null,bytes=0;
  return {
    get active() {return startedAt!==null && endedAt===null;},
    begin(now) {if(startedAt===null)startedAt=now;},
    add(amount,now) {
      if(startedAt!==null && endedAt===null && now>=startedAt && Number.isFinite(amount) && amount>=0)bytes+=amount;
    },
    close(now) {if(startedAt!==null && endedAt===null)endedAt=Math.max(startedAt,now);},
    snapshot(now) {
      const elapsedMs=startedAt===null?0:Math.max(0,(endedAt??now)-startedAt);
      return {bytes,elapsedMs,mbps:elapsedMs>0?bytes*8/elapsedMs/1000:0};
    }
  };
}

export const INITIAL_UPLOAD_BYTES = 16 * 1024;
export const MAX_UPLOAD_BYTES = 1024 * 1024;
export function nextUploadSize(bytes, elapsedMs) {
  return Math.min(MAX_UPLOAD_BYTES,Math.max(4*1024,Math.round(bytes*400/Math.max(1,elapsedMs))));
}
