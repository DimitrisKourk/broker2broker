import { Link, useMatch, useResolvedPath } from "react-router"
import { useTranslation } from "react-i18next"
import './NavBarProfile.css'
import { useAuth } from "../AuthContext/AuthContext"
import ProfilePicture from "../ProfilePicture/ProfilePicture";
function NavBarProfile() {
        const auth=useAuth();
        const { t } = useTranslation();
        return (
            <div className="profile-nav-container">
                <nav className="profile-nav">
                    <ProfilePicture userId={auth.user.user_id}/>
                    <ul>
                        <CustomLink to={"/my-profile/"+auth.user.username}>{t('nav.profile.myProfile')}</CustomLink>  
                        <CustomLink to={"/my-profile/"+auth.user.username+"/dashboard"}>{t('nav.profile.dashboard')}</CustomLink>  
                        <CustomLink to={"/my-profile/"+auth.user.username+"/associates"}>{t('nav.profile.associates')}</CustomLink>  
                        <CustomLink to={"/my-profile/"+auth.user.username+"/subscription"}>{t('nav.profile.subscription')}</CustomLink>  
                    </ul>
                </nav>
            </div>

        )
    }

    function CustomLink({ to, children, ...props }) {
        const resolvedPath = useResolvedPath(to)
        const isActive = useMatch({ path: resolvedPath.pathname, end: true })
    
        return (
            <li className={isActive ? "active" : ""}>
                <Link to={to} {...props}>
                    {children}
                </Link>
            </li>
        )
    }
export default NavBarProfile
