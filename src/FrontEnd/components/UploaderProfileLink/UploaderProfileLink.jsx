import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { useAuth } from "../AuthContext/AuthContext"
import ProfilePicture from "../ProfilePicture/ProfilePicture"
import './UploaderProfileLink.css'

//a broker's profile picture (and, with showName, their name) as one link to their profile.
//name falls back to the username; with showName off it still labels the link for screen readers
function UploaderProfileLink({userId,username,name,showName=true}) {
    const auth=useAuth();
    const { t } = useTranslation();
    const label=name || username;
    //your own profile lives under a different route
    const profileUrl=(auth.user?.user_id===userId ? "/my-profile/" : "/profile/")+username;
  return (
    <Link to={profileUrl} className={"uploader-profile-link"+(showName ? "" : " uploader-profile-link--icon")} aria-label={t('property.uploader.viewProfile',{name:label})}>
        <ProfilePicture userId={userId}/>
        {showName && <span className="uploader-profile-link-name">{label}</span>}
    </Link>
  )
}

export default UploaderProfileLink
