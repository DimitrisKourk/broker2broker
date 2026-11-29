import { useProfile } from "../UserProfileContext/UserProfileContext"
import { useTranslation } from "react-i18next"
import ProfilePicture from "../ProfilePicture/ProfilePicture";
import TextInputComponent from "../TextInputComponent/TextInputComponent";
import { useState } from "react";
import UploadProfileImage from "../UploadProfileImage/UploadProfileImage";
import LanguageToggle from "../LanguageToggle/LanguageToggle";
import './ProfileDetails.css'
import { useAuth } from "../AuthContext/AuthContext";
function ProfileDetails() {
  const context=useProfile();
  const auth=useAuth();
  const { t } = useTranslation();
  const [user,setUser]=useState(context.user)  
  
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
        {/*preferences - placeholder spot until the profile settings get their proper design*/}
        <div className="profile-preference">
            <span>{t('language.toggleLabel')}</span>
            <LanguageToggle/>
        </div>
    </div>
  )
}

export default ProfileDetails