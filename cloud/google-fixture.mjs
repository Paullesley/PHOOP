// Only copied into the temporary local test Worker. No live Google requests.
async function mockGoogle(url,opts){
 // Use workerd's real Request parser before mocking the provider. A bare
 // mock would accept redirect modes unsupported by the Worker configuration.
 const request=new Request(url,opts);
 if(request.redirect!=='error')throw Error('Google requests must reject redirects');
 const json=(body,status=200)=>Response.json(body,{status});
 if(url.endsWith('/token')){
   if(opts.headers?.['Content-Type']!=='application/x-www-form-urlencoded')return json({error:'invalid_request'},400);
   if(opts.body.get('grant_type')==='refresh_token'){
     if(opts.body.get('refresh_token')!=='fixture-private-refresh')return json({error:'invalid_grant'},400);
     return json({access_token:'fresh',expires_in:3600});
   }
   const code=opts.body.get('code');
   if(!opts.body.get('code_verifier'))return json({},400);
   if(code==='offline')throw Error('fixture offline');
   if(code==='bad-client')return json({error:'invalid_client',error_description:'fixture-private-value'},401);
   if(code==='bad-code')return json({error:'invalid_grant'},400);
   if(code==='no-refresh')return json({access_token:'fixture-private-value'});
   if(code==='busy')return json({},503);
   if(['unlinked','forbidden','down','unknown'].includes(code))
     return json({access_token:code,refresh_token:'fixture-private-refresh',scope:scope('sleep')});
   if(code==='long')return json({access_token:'short',refresh_token:'fixture-private-refresh',expires_in:1,refresh_token_expires_in:2592000,scope:scope('sleep')});
   if(code!=='valid')return json({},400);
   return json({access_token:'short',refresh_token:'fixture-private-refresh',expires_in:1,
     scope:Object.keys(groups).map(scope).join(' ')});
 }
 if(url.endsWith('/revoke'))return json({});
 if(url.endsWith('/identity')){
   switch(opts.headers.Authorization){
     case 'Bearer unlinked':return json({error:{status:'FAILED_PRECONDITION',details:[{reason:'ACCOUNT_NOT_LINKED'}]}},400);
     case 'Bearer forbidden':return json({},403);
     case 'Bearer down':return json({},503);
     case 'Bearer unknown':return json({},400);
     default:return json({healthUserId:'fictional-user'});
   }
 }
 const uri=new URL(url);
 if(opts.headers.Authorization!=='Bearer fresh'||uri.searchParams.get('dataSourceFamily')!=='users/me/dataSourceFamilies/google-wearables')return json({},401);
 if(uri.pathname.includes('/sleep/')){
   if(!uri.pathname.endsWith(':reconcile')||!uri.searchParams.get('filter').includes('sleep.interval.end_time'))return json({},400);
   return json({dataPoints:[]});
 }
 if(uri.pathname.includes('/heart-rate/')){
   return json({dataPoints:[{heartRate:{beatsPerMinute:81,sampleTime:{physicalTime:new Date(Date.now()-3000).toISOString()}}}]});
 }
 if(uri.pathname.includes('/steps/')){
   const second=uri.searchParams.get('pageToken');
   return json({dataPoints:[{steps:{count:second?34:1200,interval:{startTime:new Date(Date.now()-(second?0:60000)).toISOString()}}}],
     nextPageToken:second?undefined:'next'});
 }
 if(uri.pathname.includes('/exercise/')){
   const start=new Date();
   return json({dataPoints:[{exercise:{displayName:'Weight training',interval:{
     startTime:start.toISOString(),endTime:new Date(+start+77*60000).toISOString()
   }}}]});
 }
 return json({dataPoints:[]});
}
