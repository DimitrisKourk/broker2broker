import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import './AuthPortal.css'

function AuthPortal() {
    const { t } = useTranslation()
    const nagivate=useNavigate();
    const handleRedirectLogin=()=>{
        nagivate("/auth/login")
    }
    const handleRedirectRegister=()=>{
        nagivate("/auth/register")
    }
    
  return (
    <div className='auth-portal-wrapper'>
        <div className='login-button-wrapper' onClick={handleRedirectLogin}>
            <div className='login-button'>{t('common.logIn')}</div>
        </div>
        <div className='register-button-wrapper' onClick={handleRedirectRegister}>
            <div className='register-button'  >{t('common.register')}</div>
        </div>
    </div>
  )
}

export default AuthPortal