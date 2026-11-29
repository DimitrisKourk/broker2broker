import React from 'react'
import { useTranslation } from "react-i18next"
import {Link} from "react-router";
import {useState} from "react";
import {useAuth} from "../../components/AuthContext/AuthContext";
import './UserLogin.css'

function UserLogin({redirectionURL}) {

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");

    const auth = useAuth();
    const { t } = useTranslation();
    const handleSubmit =async (event) => {
        event.preventDefault();

        if (!password.trim() || !username.trim()) {
            alert(t("login.emptyInput"));
        } else {
           await auth.loginAction({username: username, password: password},redirectionURL);
        }

    };


    const handleUsernameChange = (event) => {
        setUsername(event.target.value);
    };
    const handlePasswordChange = (event) => {
        setPassword(event.target.value);
    };

    return (
        <div className="auth-form-page">
            <div className="auth-form-card">
                <h2>{t('login.title')}</h2>
                <p className="auth-form-subtitle">{t('login.subtitle')}</p>

                <form onSubmit={(event)=>handleSubmit(event)}>
                    <label htmlFor="first">
                        {t('common.username')}
                    </label>
                    <input type="text" id="first" name="first"
                           placeholder={t('login.usernamePlaceholder')} required onChange={handleUsernameChange}/>

                    <label htmlFor="password">
                        {t('common.password')}
                    </label>
                    <input type="password" id="password" name="password"
                           placeholder={t('login.passwordPlaceholder')} required onChange={handlePasswordChange}/>

                    <button type="submit" className="auth-form-submit">
                        {t('common.submit')}
                    </button>
                </form>

                <p className="auth-form-footer">{t('login.notRegistered')}{' '}
                    <Link to="/auth/register">
                        {t('login.createAccount')}
                    </Link>
                </p>
            </div>
        </div>
    )
}

export default UserLogin
