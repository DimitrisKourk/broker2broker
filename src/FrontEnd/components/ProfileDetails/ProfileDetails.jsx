import { useProfile } from "../UserProfileContext/UserProfileContext"
import { useTranslation } from "react-i18next"
import ProfilePicture from "../ProfilePicture/ProfilePicture";
import TextInputComponent from "../TextInputComponent/TextInputComponent";
import { useState, useEffect } from "react";
import UploadProfileImage from "../UploadProfileImage/UploadProfileImage";
import LanguageToggle from "../LanguageToggle/LanguageToggle";
import './ProfileDetails.css'
import { useAuth } from "../AuthContext/AuthContext";
import { apiFetch } from "../../utils/apiClient";
import PrimaryUnitChangeNote from "../PrimaryUnitChangeNote/PrimaryUnitChangeNote";
function ProfileDetails() {
  const context=useProfile();
  const auth=useAuth();
  const { t } = useTranslation();
  const [user,setUser]=useState(context.user)  
  //read-only: admins set the primary unit, so it's shown with how to ask for a change
  const [primaryUnit,setPrimaryUnit]=useState(null);

  useEffect(()=>{
    apiFetch('/api/user/my-access-zone')
    .then(res=>{ if(res.success) setPrimaryUnit(res.primaryUnit); })
    .catch(e=>console.log(e));
  },[]);
  
  const handleNameChange=(event)=>{
        setUser({...user,name:event.target.value});
    }
  return (
    <div className="profile-settings-details">
        <div className="profile-picture-settings">
            <ProfilePicture userId={auth.user.user_id}/>
            <UploadProfileImage/>
        </div>
        <TextInputComponent mode={"text"} label={t('profile.name')} inputId={'name'} value={user?.name} onChange={handleNameChange}/>
        <div className="profile-primary-unit">
            <span>{t('myPlan.primaryUnitLabel', {unit: primaryUnit ? `Π.Ε. ${primaryUnit.name}` : t('myPlan.notSet')})}</span>
            <PrimaryUnitChangeNote/>
        </div>
        {/*preferences - placeholder spot until the profile settings get their proper design*/}
        <div className="profile-preference">
            <span>{t('language.toggleLabel')}</span>
            <LanguageToggle/>
        </div>
    </div>
  )
}

export default ProfileDetails