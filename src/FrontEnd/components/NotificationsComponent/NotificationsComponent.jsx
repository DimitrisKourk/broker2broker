import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './NotificationsComponent.css'
function NotificationsComponent() {
    const [notificationCount,setNotificationCount]=useState(1);
    const [open,setOpen]=useState(false);
    const { t } = useTranslation();
    useEffect(()=>{

    },[notificationCount])
  return (
    <div className="notifications-dropdown-container">
        <div className="notifications-dropdown" onClick={()=>(setOpen(!open))}>
            {notificationCount>0 ? <span className="notifications-icon-count" >{notificationCount}</span>:null}
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 16 16"><path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2M8 1.918l-.797.161A4 4 0 0 0 4 6c0 .628-.134 2.197-.459 3.742-.16.767-.376 1.566-.663 2.258h10.244c-.287-.692-.502-1.49-.663-2.258C12.134 8.197 12 6.628 12 6a4 4 0 0 0-3.203-3.92zM14.22 12c.223.447.481.801.78 1H1c.299-.199.557-.553.78-1C2.68 10.2 3 6.88 3 6c0-2.42 1.72-4.44 4.005-4.901a1 1 0 1 1 1.99 0A5 5 0 0 1 13 6c0 .88.32 4.2 1.22 6"/></svg>
        </div>
        {open?<div className="notifications-dropdown-menu">
                    <div className="notifications-dropdown-triangle"></div>
                    <div className="notifications-dropdown-header">
                        
                        <div className="notifications-dropdown-heading">{t('notifications.title')}
                            </div>
                        {notificationCount>0 ? <div className="notifications-dropdown-header-count">{notificationCount}</div>:null}
                    </div>
                    <div className="dropdown-body">

                    </div> 
                </div>
        :null}
    </div>
  )
}

export default NotificationsComponent