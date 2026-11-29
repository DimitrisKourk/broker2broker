import {Link} from "react-router";
import { useTranslation } from "react-i18next"
import {useState,useEffect} from "react";
import { apiFetch } from "../../utils/apiClient";
import {useAuth} from "../../components/AuthContext/AuthContext";
import LocationPicker from "../../components/LocationPicker/LocationPicker";
import { isValidField, validateRegistration } from "../../../Shared/registrationValidation";
import '../UserLogin/UserLogin.css'
import './UserRegister.css'

//green check when valid, red x when invalid
function ValidityIcon({valid}) {
    return (
        <svg className={valid ? "validity-icon valid" : "validity-icon invalid"} xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
            {valid
                ? <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0m-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z"/>
                : <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293z"/>}
        </svg>
    );
}

function PendingIcon() {
    return (
        <svg className="validity-icon pending" xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
            <path d="M5.255 5.786a.237.237 0 0 0 .241.247h.825c.138 0 .248-.113.266-.25.09-.656.54-1.134 1.342-1.134.686 0 1.314.343 1.314 1.168 0 .635-.374.927-.965 1.371-.673.489-1.206 1.06-1.168 1.987l.003.217a.25.25 0 0 0 .25.246h.811a.25.25 0 0 0 .25-.25v-.105c0-.718.273-.927 1.01-1.486.609-.463 1.244-.977 1.244-2.056 0-1.511-1.276-2.241-2.673-2.241-1.267 0-2.655.59-2.75 2.286m1.557 5.763c0 .533.425.927 1.01.927.609 0 1.028-.394 1.028-.927 0-.552-.42-.94-1.029-.94-.584 0-1.009.388-1.009.94"/>
        </svg>
    );
}

//wraps an input and shows its validation rule in a bubble while the input is hovered or focused
//defined outside UserRegister so the wrapped input isn't remounted (losing focus) on every render
//shows a red x inside the input while it's invalid, unless a custom icon is passed
function HelpBubble({field, invalid, icon, children}) {
    const { t } = useTranslation();
    return (
        <div className="help-bubble-anchor">
            <div className="input-with-icon">
                {children}
                {icon ?? (invalid && <ValidityIcon valid={false}/>)}
            </div>
            <span id={`${field}-help`} role="tooltip" className={invalid ? "help-bubble invalid" : "help-bubble"}>
                {t(`register.rules.${field}`)}
            </span>
        </div>
    );
}

function UserRegister() {
    const [name,setName ] = useState("");
    const [surname,setSurname ] = useState("");
    const [businessName,setBusinessName ] = useState("");
    const [afm,setAfm ] = useState("");
    //the picked search result; only its settlement id is sent - the server writes area_of_operation from it
    const [office,setOffice ] = useState(null);
    const [email,setEmail ] = useState("");
    const [phoneMobile,setPhoneMobile ] = useState("");
    const [phoneLandline,setPhoneLandline ] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [usernameStatus, setUsernameStatus] = useState("checking"); // 'checking' | 'available' | 'taken'
    const [touched, setTouched] = useState({}); // fields the user has left at least once - errors only show for these
    const auth = useAuth();
    const { t } = useTranslation();

    const userData={name:name,surname:surname,business_name:businessName,afm:afm,proposed_location_id:office?.location_id ?? "",email:email,phone_mobile:phoneMobile,phone_landline:phoneLandline,username: username, password: password};
    const errors = validateRegistration(userData);
    const usernameIsValid = isValidField("username", username);

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!canSubmit) {
            //reveal every error, including fields the user never focused
            setTouched(Object.fromEntries(Object.keys(userData).map(field => [field, true])));
        } else {
            apiFetch('/api/user/auth/register/submit-user-info', { method: "POST", json: userData })
            .then(res => {
                //log the new (role 0) user straight in so the approval-pending page's guard lets them through
                if (res.registerUser && res.createRequest) auth.loginAction({username: username, password: password}, "/approval-pending");
                else alert(res.message ?? t("register.failed"));
            })
            .catch(e => {
                console.log(e)
            })
        }
    };

    useEffect(() => {
        if (!usernameIsValid) return;
        // ignore responses for a username that has since been edited
        let cancelled = false;
        const delayDebounceFn = setTimeout(() => {
            apiFetch('/api/user/auth/register/check-username', { method: "POST", json: {username: username} })
                .then(res => {
                    if (!cancelled) setUsernameStatus(res.usernameExists ? "taken" : "available")
                })
                .catch(e => {
                    console.log(e)
                })
        }, 2000)

        return () => {
            cancelled = true;
            clearTimeout(delayDebounceFn)
        }
    }, [username, usernameIsValid])

    const handleNameChange = (event) => {
        setName(event.target.value);
    }
    const handleSurnameChange = (event) => {
        setSurname(event.target.value);
    }
    const handleBusinessNameChange = (event) => {
        setBusinessName(event.target.value);
    }
    const handleAfmChange = (event) => {
        setAfm(event.target.value);
    }
    const handleOfficeSelect = (location) => {
        setOffice(location);
        setTouched(prev => ({...prev, proposed_location_id: true}));
    }
    const handleEmailChange = (event) => {
        setEmail(event.target.value);
    }
    const handlePhoneMobileChange = (event) => {
        setPhoneMobile(event.target.value);
    }
    const handlePhoneLandlineChange = (event) => {
        setPhoneLandline(event.target.value);
    }
    const handleUsernameChange = (event) => {
        setUsername(event.target.value);
        setUsernameStatus("checking");
    };
    const handlePasswordChange = (event) => {
        setPassword(event.target.value);
    };
    const handleConfirmPasswordChange = (event) => {
        setConfirmPassword(event.target.value);
    }

    const handleBlur = (field) => () => {
        setTouched(prev => ({...prev, [field]: true}));
    }

    const showError = (field) => touched[field] && errors[field];

    const passwordsMatch = password === confirmPassword && password !== '';
    const canSubmit = passwordsMatch && Object.keys(errors).length === 0 && usernameStatus === "available";

    return (
        <div className="auth-form-page">
            <div className="auth-form-card register-card">
                <h2>{t('register.title')}</h2>
                <p className="auth-form-subtitle">{t('register.subtitle')}</p>

                <form onSubmit={(event)=>handleSubmit(event)} className="register-form-grid">
                    <h3 className="register-section-title">{t('register.businessData')}</h3>

                    <div className="form-field">
                        <label htmlFor="name">{t('register.fields.name')}</label>
                        <HelpBubble field="name" invalid={showError("name")}>
                            <input type="text" id="name" name="name"
                               placeholder={t('register.placeholders.name')} required aria-describedby="name-help" className={showError("name") ? "input-invalid" : ""}
                                   onChange={handleNameChange} onBlur={handleBlur("name")}/>
                        </HelpBubble>
                    </div>

                    <div className="form-field">
                        <label htmlFor="surname">{t('register.fields.surname')}</label>
                        <HelpBubble field="surname" invalid={showError("surname")}>
                            <input type="text" id="surname" name="surname"
                                   placeholder={t('register.placeholders.surname')} required aria-describedby="surname-help" className={showError("surname") ? "input-invalid" : ""}
                                   onChange={handleSurnameChange} onBlur={handleBlur("surname")}/>
                        </HelpBubble>
                    </div>

                    <div className="form-field">
                        <label htmlFor="businessName">{t('register.fields.business_name')}</label>
                        <HelpBubble field="business_name" invalid={showError("business_name")}>
                            <input type="text" id="businessName" name="businessName"
                                   placeholder={t('register.placeholders.business_name')} required aria-describedby="business_name-help" className={showError("business_name") ? "input-invalid" : ""}
                                   onChange={handleBusinessNameChange} onBlur={handleBlur("business_name")}/>
                        </HelpBubble>
                    </div>
                    <div className="form-field">
                        <label htmlFor="afm">{t('register.fields.afm')}</label>
                        <HelpBubble field="afm" invalid={showError("afm")}>
                            <input type="text" id="afm" name="afm"
                                   placeholder={t('register.placeholders.afm')} required aria-describedby="afm-help" className={showError("afm") ? "input-invalid" : ""}
                                   onChange={handleAfmChange} onBlur={handleBlur("afm")}/>
                        </HelpBubble>
                    </div>

                    <div className="form-field form-field-full">
                        <label htmlFor="registeredOffice">{t('register.fields.proposed_location_id')}</label>
                        <HelpBubble field="proposed_location_id" invalid={showError("proposed_location_id")}>
                            <LocationPicker plain inputId="registeredOffice" placeholder={t('register.placeholders.proposed_location_id')}
                                            inputClassName={showError("proposed_location_id") ? "input-invalid" : ""}
                                            describedBy="proposed_location_id-help" onSelect={handleOfficeSelect}
                                            onBlur={handleBlur("proposed_location_id")}/>
                        </HelpBubble>
                        {/* the picker keeps its last pick while the text is edited, so show what will be submitted */}
                        {office &&
                            <span className="register-office-picked">
                                {t('register.officePicked', {place: office.label, unit: office.regional_unit_name})}
                            </span>}
                    </div>
                    <div className="form-field">
                        <label htmlFor="email">{t('register.fields.email')}</label>
                        <HelpBubble field="email" invalid={showError("email")}>
                            <input type="email" id="email" name="email"
                                   placeholder={t('register.placeholders.email')} required aria-describedby="email-help" className={showError("email") ? "input-invalid" : ""}
                                   onChange={handleEmailChange} onBlur={handleBlur("email")}/>
                        </HelpBubble>
                    </div>
                    <div className="form-field">
                        <label htmlFor="phoneMobile">{t('register.fields.phone_mobile')}</label>
                        <HelpBubble field="phone_mobile" invalid={showError("phone_mobile")}>
                            <input type="text" id="phoneMobile" name="phoneMobile"
                                   placeholder={t('register.placeholders.phone_mobile')} required aria-describedby="phone_mobile-help" className={showError("phone_mobile") ? "input-invalid" : ""}
                                   onChange={handlePhoneMobileChange} onBlur={handleBlur("phone_mobile")}/>
                        </HelpBubble>
                    </div>
                    <div className="form-field">
                        <label htmlFor="phoneLandline">{t('register.fields.phone_landline')}</label>
                        <HelpBubble field="phone_landline" invalid={showError("phone_landline")}>
                            <input type="text" id="phoneLandline" name="phoneLandline"
                                   placeholder={t('register.placeholders.phone_landline')} required aria-describedby="phone_landline-help" className={showError("phone_landline") ? "input-invalid" : ""}
                                   onChange={handlePhoneLandlineChange} onBlur={handleBlur("phone_landline")}/>
                        </HelpBubble>
                    </div>

                    <h3 className="register-section-title">{t('register.account')}</h3>

                    <div className="form-field form-field-full">
                        <label htmlFor="username">{t('register.fields.username')}</label>
                        <HelpBubble field="username" invalid={showError("username")}
                                    icon={username === '' ? undefined : (usernameIsValid && usernameStatus === "checking"
                                        ? <PendingIcon/>
                                        : <ValidityIcon valid={usernameIsValid && usernameStatus === "available"}/>)}>
                            <input type="text" id="username" name="username"
                                   placeholder={t('register.placeholders.username')} required aria-describedby="username-help" className={showError("username") ? "input-invalid" : ""}
                                   onChange={handleUsernameChange} onBlur={handleBlur("username")}/>
                        </HelpBubble>
                    </div>

                    <div className="form-field">
                        <label htmlFor="password">{t('register.fields.password')}</label>
                        <HelpBubble field="password" invalid={showError("password")}>
                            <input type="password" id="password" name="password"
                                   placeholder={t('register.placeholders.password')} required aria-describedby="password-help" className={showError("password") ? "input-invalid" : ""}
                                   onChange={handlePasswordChange} onBlur={handleBlur("password")}/>
                        </HelpBubble>
                    </div>
                    <div className="form-field">
                        <label htmlFor="confirmPassword">{t('register.fields.confirmPassword')}</label>
                        <div className="input-with-icon">
                            <input type="password" id="confirmPassword" name="confirmPassword"
                                   placeholder={t('register.placeholders.confirmPassword')} required onChange={handleConfirmPasswordChange}/>
                            {confirmPassword!=='' && <ValidityIcon valid={passwordsMatch && isValidField("password", password)}/>}
                        </div>
                    </div>

                    <button type="submit" className="auth-form-submit register-submit" disabled={!canSubmit}>
                        {t('common.submit')}
                    </button>
                </form>

                <p className="auth-form-footer">{t('register.alreadyRegistered')}{' '}
                    <Link to="/auth/login">
                        {t('register.loginToAccount')}
                    </Link>
                </p>
            </div>
        </div>
    )
}

export default UserRegister