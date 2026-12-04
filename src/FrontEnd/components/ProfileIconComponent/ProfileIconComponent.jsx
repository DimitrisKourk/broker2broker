import './ProfileIconComponent.css';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../AuthContext/AuthContext';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { isAdmin } from '../../utils/roles';
function ProfileIconComponent() {
    const [open,setOpen]=useState(false);
    const auth=useAuth();
    const { t } = useTranslation();
    const containerRef=useRef(null);

    const closeMenu=()=>setOpen(false);

    //close the menu on a click anywhere outside it (the icon itself still toggles) or on Escape
    useEffect(()=>{
        if(!open) return;
        const handleOutsideClick=(e)=>{
            if(containerRef.current && !containerRef.current.contains(e.target)){
                setOpen(false);
            }
        };
        const handleEscape=(e)=>{
            if(e.key==='Escape') setOpen(false);
        };
        document.addEventListener('mousedown',handleOutsideClick);
        document.addEventListener('keydown',handleEscape);
        return ()=>{
            document.removeEventListener('mousedown',handleOutsideClick);
            document.removeEventListener('keydown',handleEscape);
        };
    },[open]);

  return (
    <div className="profile-dropdown-container" ref={containerRef}>
        <div className="profile-dropdown" onClick={()=>(setOpen(!open))}>
        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="bi bi-person-circle" viewBox="0 0 16 16"><path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/><path fillRule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"/></svg>
        </div>
        {open?<div className="profile-dropdown-menu">
                    <div className="notifications-dropdown-triangle"></div>
                    <div className="profile-dropdown-body">
                        <Link to={"/my-profile/"+auth.user.username } className='profile-link' onClick={closeMenu}>{t('profileMenu.profile')}</Link>
                        <Link to='/my-properties' className='properties-link' onClick={closeMenu}>{t('profileMenu.properties')}</Link>
                        {isAdmin(auth.user)?<Link to='/admin/home' className='admin-link' onClick={closeMenu}>{t('profileMenu.admin')}</Link>:null}
                        <button className='logout-button' onClick={()=>auth.logOut()} aria-label={t('common.logOut')} title={t('common.logOut')}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-box-arrow-right" viewBox="0 0 16 16" aria-hidden="true">
                                <path fillRule="evenodd" d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0z"/>
                                <path fillRule="evenodd" d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708z"/>
                            </svg>
                        </button>
                    </div>
                </div>
        :null}
    </div>
  )
}

export default ProfileIconComponent