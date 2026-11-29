import React from 'react'
import { useTranslation } from "react-i18next"
import LanguageToggle from '../LanguageToggle/LanguageToggle';
import { Link, useMatch, useResolvedPath } from "react-router"
import './NavBarLandingPage.css'
import { useAuth } from '../AuthContext/AuthContext'
import ProfileIconComponent from '../ProfileIconComponent/ProfileIconComponent';


function NavBarLandingPage() {
        const auth=useAuth();
        const { t } = useTranslation();
        return (
            <>
            <nav className="landing-page-nav">
                <Link to="/" className="site-title">PropertiesB2B</Link>
                <ul>
                    <CustomLink to="/">{t('nav.main')}</CustomLink>
                    <CustomLink to="/pricing">{t('nav.pricing')}</CustomLink>
                    <CustomLink to="/about">{t('nav.about')}</CustomLink>
                    {auth.isAuthenticated==='false'? <CustomLink to="/auth">{t('nav.loginRegister')}</CustomLink>: <ProfileIconComponent/>}
                    <li><LanguageToggle/></li>

                </ul>
            </nav>
            </>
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

export default NavBarLandingPage
