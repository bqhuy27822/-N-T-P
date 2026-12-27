/* Shared, dependency-free logic for Ghi Nho. */
(function(root){
  'use strict';
  function normalizeAnswer(value){return String(value??'').normalize('NFC').replace(/[\p{P}\s]+/gu,'');}
  function exactMatch(a,b){return normalizeAnswer(a)===normalizeAnswer(b);}
  function similarity(a,b){
    const x=normalizeAnswer(a),y=normalizeAnswer(b);
    if(!x.length&&!y.length)return 100;
    if(!x.length||!y.length)return 0;
    let prev=Array.from({length:y.length+1},(_,i)=>i);
    for(let i=1;i<=x.length;i++){
      const cur=[i];
      for(let j=1;j<=y.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));
      prev=cur;
    }
    return Math.max(0,100*(1-prev[y.length]/Math.max(x.length,y.length)));
  }
  function calculateResult(done,total,maxPoints,expired=false){
    const percentage=total>0?(done/total)*100:0;
    const completed=percentage>=80;
    const points=completed&&!expired?Number((Number(maxPoints||100)*percentage/100).toFixed(2)):0;
    return {percentage,completed,points};
  }
  function splitSentences(text){
    const clean=String(text||'').replace(/\r/g,'').trim();
    if(!clean)return [];
    const chunks=clean.match(/[^.!?\n]+(?:[.!?]+|$)|[^\n]+/gu)||[];
    return chunks.map(s=>s.trim()).filter(Boolean);
  }
  function bytesToBase64Url(bytes){
    let binary='';const chunk=0x8000;
    for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));
    return root.btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function base64UrlToBytes(raw){
    const normalized=raw.replace(/-/g,'+').replace(/_/g,'/');
    const padded=normalized+'='.repeat((4-normalized.length%4)%4);
    return Uint8Array.from(root.atob(padded),c=>c.charCodeAt(0));
  }
  async function encodePayload(payload){
    const input=new TextEncoder().encode(JSON.stringify(payload));
    if('CompressionStream' in root){
      try{
        const stream=new Blob([input]).stream().pipeThrough(new CompressionStream('gzip'));
        const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
        return 'g'+bytesToBase64Url(compressed);
      }catch{}
    }
    return 'j'+bytesToBase64Url(input);
  }
  async function decodePayload(token){
    if(typeof token!=='string'||!/^([gj])[A-Za-z0-9_-]+$/.test(token))return null;
    try{
      let bytes=base64UrlToBytes(token.slice(1));
      if(token[0]==='g'){
        if(!('DecompressionStream' in root))return null;
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      }
      return JSON.parse(new TextDecoder().decode(bytes));
    }catch{return null;}
  }
  root.GhiNhoCore=Object.freeze({normalizeAnswer,exactMatch,similarity,calculateResult,splitSentences,encodePayload,decodePayload});
})(typeof window!=='undefined'?window:globalThis);
