import { Link, useMatch, useResolvedPath } from "react-router"
import { useTranslation } from "react-i18next"
import './NavBarAdmin.css'
function NavBarAdmin() {
        const { t } = useTranslation();
        return (
            <div className="admin-nav-container">
                <nav className="admin-nav">
                    <ul>
                        <CustomLink to="/admin/home">{t('nav.admin.dashboard')}</CustomLink>
                        <CustomLink to="/admin/registration-requests">{t('nav.admin.registrationRequests')}</CustomLink>
                        <CustomLink to="/admin/users">{t('nav.admin.users')}</CustomLink>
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
export default NavBarAdmin
