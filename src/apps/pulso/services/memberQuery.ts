import {where,type QueryConstraint} from 'firebase/firestore';
import {getClientProfile,type ClientProfile} from '../lib/clientProfiles';
/** Keep the same authorization constraints in indexed queries and their fallbacks. */
export function memberReadConstraints(profile:ClientProfile=getClientProfile()):QueryConstraint[]{
 return profile.access==='member-pilot'?[where('profileId','==',profile.id),where('sharedWithMembers','==',true)]:[];
}
