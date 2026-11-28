export function safeReturnPath(value) {
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(value))return null;
 if(/%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f|25)/i.test(value))return null;
 try{const url=new URL(value,'https://local.invalid');return url.origin==='https://local.invalid'?url.pathname+url.search+url.hash:null;}catch{return null;}
}
