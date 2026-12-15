import {where,type QueryConstraint} from 'firebase/firestore';
import {getClientProfile,type ClientProfile} from '../lib/clientProfiles';
export function memberReadConstraints(profile:ClientProfile=getClientProfile()):QueryConstraint[]{
 if(profile.access==='member-pilot')return [where('profileId','==',profile.id),where('sharedWithMembers','==',true)];
 if(profile.access==='personal-primary')return [where('profileId','==',profile.id),where('personalScope','==',true)];
 return [where('profileId','==','fe')];
}
