import { Link, useMatch, useResolvedPath } from "react-router"
import { useTranslation } from "react-i18next"
import './NavBarProperties.css'
import { useAuth } from "../AuthContext/AuthContext"
import ProfilePicture from "../ProfilePicture/ProfilePicture";


function NavBarProperties() {
        const auth=useAuth();
        const { t } = useTranslation();
        const profileImage=import.meta.env.VITE_PROFILE_IMAGE_API_URL;
        return (
            <div className="properties-nav-container">
                <nav className="properties-nav">
                    <ProfilePicture userId={auth.user.user_id}/>
                    <ul>
                        <CustomLink to="/my-properties">{t('nav.properties.myProperties')}</CustomLink>  
                        <CustomLink to="/my-properties/associates-properties">{t('nav.properties.associatesProperties')}</CustomLink>  
                        <CustomLink to="/my-properties/favourites">{t('nav.properties.favourites')}</CustomLink>  
                        <CustomLink to="/my-properties/property-alert">{t('nav.properties.propertyAlert')}</CustomLink>  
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
export default NavBarProperties
