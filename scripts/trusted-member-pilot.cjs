'use strict';
const {normalizeEmail,validateMembership}=require('./client-access-domain.cjs');
const PILOT='sara-trusted-team-v1';
const MEMBERS=Object.freeze({'saraperondi9@gmail.com':'sara-perondi','almeidagabriela98@gmail.com':'gabriela-frinhani'});
function trustedPilotIdentity(user,access,profileId){
 const subjectId=MEMBERS[normalizeEmail(user.email)];
 if(profileId!=='sara'||!subjectId||!user.uid||user.email_verified!==true||!access||validateMembership(access,user,profileId)?.status!=='active'||access.subjectId!==subjectId)return null;
 return {uid:user.uid,email:normalizeEmail(user.email),subjectId,name:typeof user.name==='string'&&user.name.trim()?user.name.trim().slice(0,120):subjectId==='sara-perondi'?'Sara Perondi':'Gabriela Frinhani',businessProfileId:profileId,role:access.role};
}
module.exports={PILOT,MEMBERS,trustedPilotIdentity};
