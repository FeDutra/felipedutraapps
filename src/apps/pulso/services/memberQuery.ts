import {where,type QueryConstraint} from 'firebase/firestore';
import {getClientProfile,getClientProfileAmbiente,sharedOwnerEnvironment,type ClientProfile} from '../lib/clientProfiles';
export function memberReadConstraints(profile:ClientProfile=getClientProfile()):QueryConstraint[]{
 if(profile.access==='member-pilot')return [where('profileId','==',profile.id),where('sharedWithMembers','==',true)];
 if(sharedOwnerEnvironment(profile))return [where('profileId','==','fe'),where('sharedWithPersonalNati','==',true),where('originAmbiente','==',getClientProfileAmbiente())];
 return [];
}
